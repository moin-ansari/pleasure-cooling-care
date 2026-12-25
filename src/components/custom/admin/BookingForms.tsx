"use client";
import React from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Field, { FieldError } from "@/components/custom/admin/Field";
import { useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import { TIME_SLOTS } from "@/constants/booking";
import { istDateString } from "@/lib/time";
import { BookingEditSchema, CancelInputSchema, NoteInputSchema, PriceInputSchema } from "@/schema/adminBooking";
import { AmountsCorrectionSchema } from "@/schema/finance";
import type { AdminBookingDetail } from "@/lib/domain/adminBookings";
import { rupees } from "@/lib/money";
import { slotLabel } from "@/lib/words";

// The small forms on a booking. Each one hands back the booking as the server now has it.

const CANCEL_REASONS = ["Customer asked to cancel", "Customer not reachable", "No technician available", "Duplicate booking", "Outside our area"];
const PRICE_REASONS = ["Extra work found", "Discount given", "Wrong price shown", "Parts needed"];
const labelClass = "text-xs font-medium";

interface Props {
  booking: AdminBookingDetail;
  onSaved: (b: AdminBookingDetail) => void;
  onClose: () => void;
}

function Chips({ items, onPick }: { items: string[]; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onPick(r)}
          className="rounded-md border bg-slate-50 px-2.5 py-1 text-xs text-slate-700 active:bg-slate-100"
        >
          {r}
        </button>
      ))}
    </div>
  );
}

export function PriceForm({ booking, onSaved, onClose }: Props) {
  const form = useZodForm(PriceInputSchema, { price: booking.price, note: "" });
  const save = useSave<AdminBookingDetail>({
    fail: "Could not update the price",
    onDone: (b, message) => {
      toast.success(message);
      onSaved(b);
      onClose();
    },
    onFail: (message) => form.setError("root", { message }),
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.send("PUT", `/api/admin/bookings/${booking.id}/price`, v))}
      className="grid gap-2 rounded-lg border bg-slate-50 p-2.5"
      noValidate
    >
      <label htmlFor="price-input" className={labelClass}>
        New price
      </label>
      <Input type="number" inputMode="numeric" min={0} onFocus={(e) => e.target.select()} {...form.bind("price-input", "price", asNumber)} />
      <FieldError id="price-input">{form.error("price")}</FieldError>
      <label htmlFor="price-note" className={labelClass}>
        Reason (optional)
      </label>
      <Input {...form.bind("price-note", "note")} />
      <FieldError id="price-note">{form.error("note")}</FieldError>
      <Chips items={PRICE_REASONS} onPick={(v) => form.setValue("note", v)} />
      <FieldError>{form.errors.root?.message}</FieldError>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={save.saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={save.saving}>
          {save.saving ? "Saving..." : "Save price"}
        </Button>
      </div>
    </form>
  );
}

export function AmountsForm({ booking, onSaved, onClose }: Props) {
  const form = useZodForm(AmountsCorrectionSchema, {
    laborAmount: booking.laborAmount,
    partsAmount: booking.partsAmount,
    amountCollected: booking.amountCollected ?? 0,
    note: "",
  });
  const save = useSave<{ booking: AdminBookingDetail; commissionChange: number }>({
    fail: "Could not correct the amounts",
    onDone: ({ booking: b, commissionChange: change }) => {
      toast.success(change === 0 ? "Amounts corrected" : `Amounts corrected. Commission changed by ${change > 0 ? "+" : "-"}${rupees(Math.abs(change))}`);
      onSaved(b);
      onClose();
    },
    onFail: (message) => form.setError("root", { message }),
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("PUT", `/api/admin/bookings/${booking.id}/amounts`, v))} className="grid gap-2" noValidate>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["fix-labor", "laborAmount", "Service charge"],
            ["fix-parts", "partsAmount", "Parts"],
            ["fix-collected", "amountCollected", "Cash collected"],
          ] as const
        ).map(([id, name, label]) => (
          <Field key={id} id={id} label={label} labelClass={labelClass} error={form.error(name)}>
            <Input type="number" inputMode="numeric" min={0} {...form.bind(id, name, asNumber)} />
          </Field>
        ))}
      </div>
      <label htmlFor="fix-note" className="sr-only">
        Reason
      </label>
      <Input placeholder="Why are you correcting this?" {...form.bind("fix-note", "note")} />
      <FieldError id="fix-note">{form.error("note")}</FieldError>
      {form.errors.root && (
        <p role="alert" className="text-sm text-red-600">
          {form.errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={save.saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={save.saving}>
          {save.saving ? "Saving..." : "Save corrections"}
        </Button>
      </div>
    </form>
  );
}

export function EditBookingForm({ booking, onSaved, onClose }: Props) {
  const form = useZodForm(BookingEditSchema, {
    customerName: booking.customerName,
    streetAddress: booking.streetAddress,
    town: booking.town,
    pincode: booking.pincode,
    // Left out once a technician is confirmed: the visit can no longer be moved here.
    ...(booking.canMoveVisit ? { date: booking.date, time: TIME_SLOTS.find((t) => t === booking.time) } : {}),
  });
  const save = useSave<AdminBookingDetail>({
    fail: "Could not save. Please try again.",
    onDone: (b, message) => {
      toast.success(message);
      onSaved(b);
      onClose();
    },
    onFail: (message) => form.setError("root", { message }),
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("PUT", `/api/admin/bookings/${booking.id}/edit`, v))} className="grid gap-2" noValidate>
      {(
        [
          ["customerName", "Name"],
          ["streetAddress", "Address"],
          ["town", "Town or locality"],
          ["pincode", "Pincode"],
        ] as const
      ).map(([name, label]) => (
        <Field key={name} id={`edit-${name}`} label={label} labelClass={labelClass} error={form.error(name)}>
          <Input inputMode={name === "pincode" ? "numeric" : undefined} maxLength={name === "pincode" ? 6 : 200} {...form.bind(`edit-${name}`, name)} />
        </Field>
      ))}
      {booking.canMoveVisit && (
        <div className="grid grid-cols-2 gap-2">
          <Field id="edit-date" label="Visit date" labelClass={labelClass} error={form.error("date")}>
            <Input type="date" min={istDateString()} {...form.bind("edit-date", "date")} />
          </Field>
          <Field id="edit-time" label="Time" labelClass={labelClass} error={form.error("time")}>
            <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" {...form.bind("edit-time", "time")}>
              {TIME_SLOTS.map((t) => (
                <option key={t} value={t}>
                  {slotLabel(t)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {form.errors.root && (
        <p role="alert" className="text-sm text-red-600">
          {form.errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={save.saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={save.saving}>
          {save.saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}

export function NoteForm({ booking, onSaved }: Omit<Props, "onClose">) {
  const form = useZodForm(NoteInputSchema, { note: "" });
  const save = useSave<AdminBookingDetail>({
    fail: "Could not add the note",
    onDone: (b) => {
      onSaved(b);
      form.reset();
      toast.success("Note added");
    },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("POST", `/api/admin/bookings/${booking.id}/note`, v))} className="grid gap-1.5" noValidate>
      <label htmlFor="note-input" className={labelClass}>
        Private note for the team
      </label>
      <div className="flex gap-2">
        <Input maxLength={300} placeholder="For example: call before going" {...form.bind("note-input", "note")} />
        <Button type="submit" size="sm" className="h-10" disabled={save.saving || form.watch("note").trim().length < 2}>
          Add
        </Button>
      </div>
    </form>
  );
}

export function CancelBookingDialog({ booking, open, onSaved, onClose }: Props & { open: boolean }) {
  const form = useZodForm(CancelInputSchema, { reason: "" });
  const save = useSave<AdminBookingDetail>({
    fail: "Could not cancel. Please try again.",
    onDone: (b, message) => {
      toast.success(message);
      onSaved(b);
      onClose();
    },
    onFail: (message) => form.setError("root", { message }),
  });
  const submit = form.handleSubmit((v) => save.send("POST", `/api/admin/bookings/${booking.id}/cancel`, v));
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel booking {booking.bookingRef}?</AlertDialogTitle>
          <AlertDialogDescription>The reason is saved on the booking. This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-1.5">
          <label htmlFor="cancel-reason" className="text-sm font-medium">
            Reason
          </label>
          <textarea className="min-h-[80px] w-full rounded-md border border-input bg-background p-2 text-sm" {...form.bind("cancel-reason", "reason")} />
          <Chips items={CANCEL_REASONS} onPick={(v) => form.setValue("reason", v, { shouldValidate: form.formState.isSubmitted })} />
          {(form.errors.reason ?? form.errors.root) && (
            <p id="cancel-reason-error" role="alert" className="text-sm text-red-600">
              {(form.errors.reason ?? form.errors.root)?.message}
            </p>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose} disabled={save.saving}>
            Keep booking
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void submit();
            }}
            disabled={save.saving}
          >
            {save.saving ? "Cancelling..." : "Cancel booking"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
