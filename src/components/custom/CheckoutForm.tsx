"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { MdCheckCircleOutline } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCart } from "@/components/custom/CartProvider";
import TurnstileWidget, { TURNSTILE_SITE_KEY } from "@/components/custom/TurnstileWidget";
import CheckoutBar from "@/components/custom/CheckoutBar";
import VisitPicker from "@/components/custom/VisitPicker";
import CopyReference from "@/components/custom/CopyReference";
import FormField from "@/components/custom/FormField";
import { rememberTrackMobile } from "@/components/custom/TrackBox";
import PaymentNote from "@/components/custom/PaymentNote";
import ProblemField from "@/components/custom/ProblemField";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { problemsFor } from "@/constants/problems";
import { MAX_TOTAL_UNITS, TIME_SLOTS } from "@/constants/booking";
import { normalizeIndianMobile } from "@/lib/phone";
import { addDaysToDateString, istDateString } from "@/lib/time";
import { VISIT_DAY_ERROR, isSlotOpen, isVisitDay } from "@/lib/visitTime";
import { readAttribution } from "@/lib/attribution";
import type { ServiceItem } from "@/types/service";
import type { ServiceAreaItem } from "@/lib/domain/serviceAreas";
import { rupees } from "@/lib/money";
import { serviceLabel, slotLabel } from "@/lib/words";
import { friendlyDay } from "@/components/custom/technician/techFormat";

const selectClass =
  "flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const FormSchema = z.object({
  customerName: z.string().trim().min(2, "Enter your name").max(80),
  mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit mobile number"),
  serviceAreaId: z.string().min(1, "Choose your district"),
  town: z.string().trim().min(2, "Enter your town or village").max(80),
  pincode: z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6 digit pincode"),
  streetAddress: z.string().trim().min(5, "Enter your street or landmark").max(200),
  date: z.string().refine(isVisitDay, VISIT_DAY_ERROR),
  time: z.string().min(1, "No slots left today. Choose another day."),
  website: z.string().optional(),
});
type FormValues = z.infer<typeof FormSchema>;

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

export default function CheckoutForm({ services, areas }: { services: ServiceItem[]; areas: ServiceAreaItem[] }) {
  const router = useRouter();
  const { lines, hydrated, clear } = useCart();
  const byId = new Map(services.map((s) => [s.id, s]));
  const resolvedLines = lines.map((l) => ({ line: l, service: byId.get(l.serviceId) })).filter((r) => r.service);
  // An item the shop has stopped selling is not part of the order. The cart page says so.
  const units = resolvedLines.reduce((n, { line }) => n + line.qty, 0);
  // Nothing to order, or more than one order can hold: the cart page explains both.
  const backToCart = units === 0 || units > MAX_TOTAL_UNITS;
  const orderTotal = resolvedLines.reduce((n, { line, service }) => n + service!.price * line.qty, 0);

  const today = istDateString();

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      customerName: "",
      mobile: "",
      serviceAreaId: areas.length === 1 ? areas[0].id : "",
      town: "",
      pincode: "",
      streetAddress: "",
      date: addDaysToDateString(today, 1),
      time: "10:00 AM",
      website: "",
    },
  });

  const chosenDate = watch("date");
  const chosenTime = watch("time");
  const slots = useMemo(() => (chosenDate === today ? TIME_SLOTS.filter((t) => isSlotOpen(chosenDate, t)) : [...TIME_SLOTS]), [chosenDate, today]);
  useEffect(() => {
    if (!slots.some((t) => t === chosenTime) && chosenTime !== (slots[0] ?? "")) setValue("time", slots[0] ?? "");
  }, [slots, chosenTime, setValue]);

  // What is wrong with each repair in the cart, by service.
  const [problems, setProblems] = useState<Record<string, string>>({});
  const repairs = resolvedLines.flatMap(({ service }) => {
    const options = problemsFor(service!.applianceCategory, service!.serviceType);
    return options.length ? [{ service: service!, options }] : [];
  });
  const [pending, setPending] = useState<FormValues | null>(null);
  // What the confirm window shows. Kept after the order goes through, so the window does not turn to "0 items" while it closes.
  const [summary, setSummary] = useState<{ values: FormValues; items: number; total: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRefs, setConfirmedRefs] = useState<{ bookingRef: string; serviceType: string }[] | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const idempotencyKey = useRef(newKey());

  useEffect(() => {
    if (hydrated && backToCart && !confirmedRefs) router.replace("/cart");
  }, [hydrated, backToCart, confirmedRefs, router]);

  const submit = async () => {
    if (!pending) return;
    setSubmitting(true);
    try {
      const { website, ...rest } = pending;
      const res = await fetch("/api/bookings/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...rest,
          website,
          items: resolvedLines.map(({ line: l }) => ({ serviceId: l.serviceId, qty: l.qty, problem: problems[l.serviceId] || undefined })),
          ...readAttribution(),
          idempotencyKey: idempotencyKey.current,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        setConfirmedRefs(json.data.bookings);
        clear();
        idempotencyKey.current = newKey();
      } else {
        toast.error(json.message || "Could not place the order. Please try again.");
      }
    } catch {
      toast.error("Could not place the order. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
      setPending(null);
    }
  };

  if (!hydrated || (backToCart && !confirmedRefs)) return null;

  return (
    <div className="mb-5 lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8">
      {TURNSTILE_SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" async defer />}

      <form
        onSubmit={handleSubmit((values) => {
          setSummary({ values, items: resolvedLines.length, total: orderTotal });
          setPending(values);
        })}
        id="checkout-form"
        noValidate
        className="grid gap-6"
      >
        <VisitPicker
          date={chosenDate}
          time={chosenTime}
          onDate={(date) => setValue("date", date, { shouldValidate: date !== "" })}
          onTime={(time) => setValue("time", time, { shouldValidate: true })}
          dateField={register("date")}
          dateError={errors.date?.message}
          timeError={errors.time?.message}
        />
        <fieldset>
          <legend className="mb-2.5 text-base font-bold text-slate-900">Who should we ask for?</legend>
          <div className="grid grid-cols-2 items-start gap-3 max-[359px]:grid-cols-1">
            <FormField id="co-name" label="Full name" error={errors.customerName?.message}>
              <Input className="h-11" id="co-name" autoComplete="name" {...register("customerName")} />
            </FormField>
            <FormField id="co-mobile" label="Mobile number" error={errors.mobile?.message}>
              <Input
                className="h-11"
                id="co-mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10 digit number"
                {...register("mobile", { setValueAs: (v) => normalizeIndianMobile(String(v ?? "")) })}
              />
            </FormField>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2.5 text-base font-bold text-slate-900">Where should we come?</legend>
          <div className="grid grid-cols-2 items-start gap-3 max-[359px]:grid-cols-1">
            <FormField id="co-district" label="District" error={errors.serviceAreaId?.message}>
              <select id="co-district" className={selectClass} {...register("serviceAreaId")}>
                <option value="">Select district</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.district}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="co-town" label="Town / village" error={errors.town?.message}>
              <Input className="h-11" id="co-town" autoComplete="address-level2" {...register("town")} />
            </FormField>

            <FormField id="co-pincode" label="Pincode" error={errors.pincode?.message}>
              <Input className="h-11" id="co-pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} {...register("pincode")} />
            </FormField>
            <FormField id="co-street" label="Street / nearby location" error={errors.streetAddress?.message}>
              <Input className="h-11" id="co-street" autoComplete="street-address" {...register("streetAddress")} />
            </FormField>
          </div>
        </fieldset>
        {repairs.map(({ service, options }) => (
          <ProblemField
            key={service.id}
            id={`co-problem-${service.id}`}
            label={
              repairs.length > 1
                ? `Problem with ${serviceLabel(service.serviceType, service.applianceCategory, service.applianceSubType)}`
                : "What is the problem?"
            }
            options={options}
            labelClass="mb-1 text-base font-bold text-slate-900"
            selectClass={selectClass}
            inputClass="h-11"
            onChange={(text) => setProblems((all) => ({ ...all, [service.id]: text }))}
          />
        ))}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Leave this field empty
            <input tabIndex={-1} autoComplete="off" {...register("website")} />
          </label>
        </div>
      </form>

      <aside aria-label="Your order" className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4 lg:sticky lg:top-24 lg:mt-0 lg:p-5">
        <h2 className="mb-2 text-base font-bold text-slate-900">Your order</h2>
        <ul className="grid gap-1.5 text-sm text-slate-700">
          {resolvedLines.map(({ line, service }) => (
            <li key={line.serviceId} className="flex min-w-0 items-start justify-between gap-3">
              <span className="min-w-0 break-words">
                {serviceLabel(service!.serviceType, service!.applianceCategory, service!.applianceSubType)} &times; {line.qty}
              </span>
              <span className="shrink-0 font-medium">{rupees(service!.price * line.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 hidden items-center justify-between border-t border-blue-200 pt-3 text-lg font-bold text-slate-900 lg:flex">
          <span>Total</span>
          <span>{rupees(orderTotal)}</span>
        </div>
        <div className="mt-3">
          <PaymentNote repairs={repairs.length > 0} />
        </div>
        <Button type="submit" form="checkout-form" size="lg" className="mt-4 hidden w-full lg:flex">
          Review order
        </Button>
      </aside>

      <CheckoutBar total={orderTotal}>
        <Button type="submit" form="checkout-form" size="lg">
          Review order
        </Button>
      </CheckoutBar>

      <AlertDialog open={pending !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm your order</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="grid gap-1 text-sm text-muted-foreground">
                <span>
                  {summary?.items} {summary?.items === 1 ? "item" : "items"}, {rupees(summary?.total ?? 0)} total
                </span>
                <span>{summary && `${friendlyDay(summary.values.date)} at ${slotLabel(summary.values.time)}`}</span>
                <span>
                  {summary?.values.streetAddress}, {summary?.values.town} {summary?.values.pincode}
                </span>
                <span>Mobile: {summary?.values.mobile}</span>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <TurnstileWidget onToken={setTurnstileToken} />
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={submitting}>
              Edit details
            </Button>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                submit();
              }}
              disabled={submitting || (!!TURNSTILE_SITE_KEY && !turnstileToken)}
            >
              {submitting ? "Placing order..." : "Confirm order"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmedRefs !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              <div className="flex flex-col items-center justify-center">
                <MdCheckCircleOutline className="h-16 w-16 text-green-500" aria-hidden="true" />
                <span>Order received</span>
              </div>
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="grid gap-2 text-center">
                <span>Your booking {confirmedRefs && confirmedRefs.length > 1 ? "references" : "reference"}</span>
                <div className="grid gap-1">
                  {confirmedRefs?.map((b) => (
                    <span key={b.bookingRef} className="font-mono text-lg font-semibold text-foreground">
                      {b.bookingRef} <span className="text-xs font-normal text-muted-foreground">({b.serviceType})</span>
                    </span>
                  ))}
                </div>
                {confirmedRefs && <CopyReference references={confirmedRefs.map((b) => b.bookingRef)} />}
                <span>
                  Please save {confirmedRefs && confirmedRefs.length > 1 ? "these references" : "this reference"}. You need it to cancel, review or claim your
                  guarantee. We will confirm shortly, and you can check the status anytime with your mobile number.
                </span>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/track" onClick={() => rememberTrackMobile(summary?.values.mobile ?? "")}>
                Track order
              </Link>
            </Button>
            <Button asChild>
              <Link href="/home">Done</Link>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
