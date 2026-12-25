"use client";
import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeft, Copy, ImagePlus, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Field, { FieldError } from "@/components/custom/admin/Field";
import { useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import { ActionBar, PageTitle, Panel } from "@/components/custom/admin/ui";
import { APPLIANCE_CATEGORIES, CATEGORY_LABELS, SERVICE_TYPE_SUGGESTIONS, SUB_TYPES, type ApplianceCategoryValue } from "@/constants/appliances";
import { ServiceCreateSchema, ServiceInputSchema } from "@/schema/service";
import type { ServiceItem } from "@/types/service";
import { rupees } from "@/lib/money";

const FALLBACK_IMAGE = "/service_half1.jpeg";
const GUARANTEE_CHOICES = [0, 7, 15, 30, 90];
const fieldClass =
  "flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface Values {
  applianceCategory: ApplianceCategoryValue;
  // A new service can be made for several types at once. An existing one has one.
  applianceSubTypes?: string[];
  applianceSubType?: string;
  serviceType: string;
  price: number;
  warrantyDurationDays: number;
  durationMinutes?: number;
  image: string;
  desc: string[];
  isActive: boolean;
}

// `service` edits an existing one. `copyOf` starts a new service filled in from another.
export default function ServiceForm({ service, copyOf }: { service?: ServiceItem; copyOf?: ServiceItem }) {
  const router = useRouter();
  const base = service ?? copyOf;
  const editing = !!service;
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useZodForm<Values, Values>(editing ? ServiceInputSchema : ServiceCreateSchema, {
    applianceCategory: base?.applianceCategory ?? "AC",
    ...(editing ? { applianceSubType: service!.applianceSubType } : { applianceSubTypes: [base?.applianceSubType ?? SUB_TYPES.AC[0]] }),
    serviceType: base?.serviceType ?? "",
    price: base?.price,
    warrantyDurationDays: base?.warrantyDurationDays ?? 0,
    durationMinutes: base?.durationMinutes ?? 0,
    image: base?.image ?? "",
    desc: base?.desc?.length ? base.desc : [""],
    isActive: base?.isActive ?? true,
  });
  const { applianceCategory: category, serviceType: name, price, warrantyDurationDays: days, image, desc: bullets, isActive, ...types } = form.watch();
  const subTypes = types.applianceSubTypes ?? [types.applianceSubType ?? ""];
  const [useLink, setUseLink] = useState(false);

  // Changes made by a button. After a failed save, the problem clears as soon as it is fixed, as it does while typing.
  const change = <K extends keyof Values>(key: K, value: Values[K]) =>
    form.setValue(key, value as never, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const setTypes = (list: string[]) => (editing ? change("applianceSubType", list[0]) : change("applianceSubTypes", list));
  const toggleSubType = (t: string) => setTypes(editing ? [t] : subTypes.includes(t) ? subTypes.filter((x) => x !== t) : [...subTypes, t]);

  const uploader = useSave<{ url: string }>({
    fail: "Could not upload the image",
    onDone: ({ url }) => {
      change("image", url);
      toast.success("Image uploaded");
    },
  });
  const uploading = uploader.saving;
  const upload = (file: File) => {
    const data = new FormData();
    data.append("file", file);
    data.append("folder", "services");
    uploader.send("POST", "/api/admin/upload", data);
    if (fileRef.current) fileRef.current.value = "";
  };

  const leave = (_: unknown, message: string) => {
    toast.success(message);
    router.push("/admin/services");
    router.refresh();
  };
  const save = useSave({ fail: "Could not save. Please try again.", leaves: true, onDone: leave });
  const remover = useSave({ fail: "Could not delete. Please try again.", leaves: true, onDone: leave });
  const saving = save.saving || save.saved || remover.saving || remover.saved;

  const submit = form.handleSubmit((v) => (editing ? save.send("PUT", `/api/services/${service!.id}`, v) : save.send("POST", "/api/services", v)));

  const onDelete = () => {
    if (service && window.confirm(`Delete "${service.serviceType}" (${service.applianceSubType})? This cannot be undone.`))
      remover.send("DELETE", `/api/services/${service.id}`);
  };

  const cancel = () => {
    if ((copyOf || form.formState.isDirty) && !window.confirm("Leave without saving your changes?")) return;
    router.push("/admin/services");
  };

  const previewBullets = bullets.map((b) => b.trim()).filter(Boolean);

  return (
    <form onSubmit={submit} className="max-w-3xl pb-20" noValidate>
      <button type="button" onClick={cancel} className="mb-1 inline-flex items-center gap-1 text-sm text-blue-700">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Services
      </button>
      <PageTitle
        title={editing ? "Edit service" : copyOf ? "Copy service" : "Add service"}
        sub={copyOf ? `Copied from ${copyOf.serviceType} (${copyOf.applianceSubType}). Choose the type it is for.` : undefined}
      />

      <div className="grid gap-4">
        <Panel title="What it is">
          <div className="grid gap-3">
            <Field id="appliance" label="Appliance">
              <select
                className={fieldClass}
                {...form.bind("appliance", "applianceCategory", { onChange: (e) => setTypes([SUB_TYPES[e.target.value as ApplianceCategoryValue][0]]) })}
              >
                {APPLIANCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label={editing ? "Type" : "Types this service is for"}
              error={form.error("applianceSubTypes") ?? form.error("applianceSubType")}
              hint={editing ? undefined : "Tick every type it applies to. One service is created for each."}
            >
              <div className="flex flex-wrap gap-2" role="group" aria-label="Types">
                {SUB_TYPES[category].map((t) => {
                  const on = subTypes.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleSubType(t)}
                      className={`min-h-[40px] rounded-md border px-3 text-sm font-medium ${on ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field id="name" label="Service name" error={form.error("serviceType")}>
              <Input className="h-11" placeholder="e.g. AC Repair" maxLength={80} {...form.bind("name", "serviceType")} />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {SERVICE_TYPE_SUGGESTIONS[category].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => change("serviceType", s)}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-200"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </Panel>

        <Panel title="Price, guarantee and time">
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field id="price" label="Price (₹)" error={form.error("price")}>
              <Input type="number" inputMode="numeric" min={0} className="h-11" onFocus={(e) => e.target.select()} {...form.bind("price", "price", asNumber)} />
            </Field>
            <Field
              id="days"
              label="Guarantee (days)"
              error={form.error("warrantyDurationDays")}
              hint="0 means no guarantee. Customers can claim a free re-service while it runs."
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                className="h-11"
                onFocus={(e) => e.target.select()}
                {...form.bind("days", "warrantyDurationDays", asNumber)}
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {GUARANTEE_CHOICES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => change("warrantyDurationDays", d)}
                    className={`rounded-md px-2.5 py-1 text-xs ${days === d ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700"}`}
                  >
                    {d === 0 ? "None" : `${d} days`}
                  </button>
                ))}
              </div>
            </Field>
            <Field id="minutes" label="Time it takes (minutes)" error={form.error("durationMinutes")} hint="Shown to customers as “About 1 hr”. 0 hides it.">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                className="h-11"
                onFocus={(e) => e.target.select()}
                {...form.bind("minutes", "durationMinutes", { setValueAs: (v) => (v === "" ? 0 : Number(v)) })}
              />
            </Field>
          </div>
        </Panel>

        <Panel title="What is included">
          <div className="grid gap-2">
            {bullets.map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                <label htmlFor={`bullet-${i}`} className="sr-only">
                  Point {i + 1}
                </label>
                <Input
                  id={`bullet-${i}`}
                  className="h-11"
                  value={b}
                  maxLength={300}
                  placeholder="e.g. Free visit and diagnosis"
                  onChange={(e) =>
                    change(
                      "desc",
                      bullets.map((x, at) => (at === i ? e.target.value : x)),
                    )
                  }
                />
                <button
                  type="button"
                  aria-label={`Remove point ${i + 1}`}
                  disabled={bullets.length === 1 && !b}
                  onClick={() => change("desc", bullets.length === 1 ? [""] : bullets.filter((_, at) => at !== i))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-slate-600 disabled:opacity-40"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            <FieldError>{form.error("desc")}</FieldError>
            {bullets.length < 10 && (
              <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => change("desc", [...bullets, ""])}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Add a point
              </Button>
            )}
          </div>
        </Panel>

        <Panel title="Photo">
          <div className="flex items-start gap-3">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border bg-slate-100">
              <Image src={image || FALLBACK_IMAGE} alt="" fill sizes="96px" className="object-cover" unoptimized />
            </div>
            <div className="grid min-w-0 flex-1 gap-2">
              <input
                ref={fileRef}
                id="service-image"
                aria-label="Service photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  <ImagePlus className="mr-1 h-4 w-4" aria-hidden="true" /> {uploading ? "Uploading..." : image ? "Change photo" : "Upload photo"}
                </Button>
                {image && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => change("image", "")}>
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-600">JPG, PNG or WebP, up to 2 MB. Without a photo the standard one is used.</p>
              <button type="button" className="justify-self-start text-xs text-blue-700 underline" onClick={() => setUseLink((v) => !v)}>
                {useLink ? "Hide link box" : "Use a link instead"}
              </button>
              {useLink && (
                <Field id="image-link" label="Image link" error={form.error("image")}>
                  <Input className="h-11" placeholder="https://... or /image.jpg" {...form.bind("image-link", "image")} />
                </Field>
              )}
              {!useLink && <FieldError>{form.error("image")}</FieldError>}
            </div>
          </div>
        </Panel>

        <Panel title="Show to customers">
          <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">
            <span>
              <span className="font-medium">{isActive ? "Shown on the website and open for bookings" : "Hidden from the website"}</span>
              <span className="block text-xs text-slate-600">Hide a service you do not offer for now. You can show it again any time.</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label="Show on the website"
              onClick={() => change("isActive", !isActive)}
              className={`relative h-7 w-12 shrink-0 rounded-full ${isActive ? "bg-blue-700" : "bg-slate-300"}`}
            >
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${isActive ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </label>
        </Panel>

        <Panel title="How customers will see it">
          <div className="flex gap-3 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {name || "Service name"} <span className="text-xs font-normal text-slate-600">({subTypes.join(" / ") || "type"})</span>
              </p>
              <p className="text-sm font-semibold text-slate-900">{rupees(price || 0)}</p>
              {days > 0 && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> {days}-day guarantee
                </p>
              )}
              <ul className="mt-1 list-disc pl-4 text-xs italic text-slate-600">
                {previewBullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded">
              <Image src={image || FALLBACK_IMAGE} alt="" fill sizes="80px" className="object-cover" unoptimized />
            </div>
          </div>
        </Panel>

        {editing && (
          <Panel title="More">
            <div className="flex flex-wrap gap-2">
              <Button asChild type="button" variant="outline" size="sm">
                <Link href={`/admin/services/new?copy=${service!.id}`}>
                  <Copy className="mr-1 h-4 w-4" aria-hidden="true" /> Duplicate
                </Link>
              </Button>
              <Button type="button" variant="outline" size="sm" className="text-red-600" onClick={onDelete} disabled={saving}>
                <Trash2 className="mr-1 h-4 w-4" aria-hidden="true" /> Delete
              </Button>
            </div>
            <p className="mt-2 text-xs text-slate-600">A service that already has bookings cannot be deleted. Hide it instead.</p>
          </Panel>
        )}
      </div>

      <ActionBar>
        <div className="flex max-w-3xl gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1" onClick={cancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" className="h-11 flex-[2]" disabled={saving || uploading}>
            {saving ? "Saving..." : editing ? "Save changes" : subTypes.length > 1 ? `Create ${subTypes.length} services` : "Create service"}
          </Button>
        </div>
      </ActionBar>
    </form>
  );
}
