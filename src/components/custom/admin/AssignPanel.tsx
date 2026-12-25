"use client";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { useZodForm } from "@/components/custom/data/useZodForm";
import { FieldError } from "@/components/custom/admin/Field";
import { ApiError } from "@/components/custom/data/api";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { istLocalToUtc, slotToHHmm } from "@/lib/time";
import type { z } from "@/schema/z";
import { AssignInputSchema } from "@/schema/adminBooking";
import type { AdminBookingDetail, AssignableTechnician } from "@/lib/domain/adminBookings";
import { slotLabel } from "@/lib/words";

const toIstLocal = (d: Date) => d.toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).replace(" ", "T").slice(0, 16);

// The customer's requested slot, or half an hour from now when that time has already passed.
function defaultArrival(b: AdminBookingDetail): string {
  if (b.confirmedArrivalAt) return toIstLocal(new Date(b.confirmedArrivalAt));
  const wanted = istLocalToUtc(`${b.date}T${slotToHHmm(b.time)}`);
  const earliest = new Date(Date.now() + 30 * 60000);
  return toIstLocal(wanted > earliest ? wanted : earliest);
}

function Badge({ tone, children }: { tone: "good" | "warn" | "plain"; children: React.ReactNode }) {
  const cls = tone === "good" ? "bg-green-100 text-green-800" : tone === "warn" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700";
  return <span className={`rounded px-1.5 py-0.5 text-xs ${cls}`}>{children}</span>;
}

export default function AssignPanel({ booking, onChanged }: { booking: AdminBookingDetail; onChanged: (b: AdminBookingDetail) => void }) {
  const assigned = booking.technician !== null;
  const [open, setOpen] = useState(false);
  const { data: list, failed } = useApi<AssignableTechnician[]>(open ? `/api/admin/bookings/${booking.id}/assignable` : null);
  const form = useZodForm(AssignInputSchema, { technicianId: booking.technician?.id ?? "", arrivalAt: defaultArrival(booking) });
  const selected = form.watch("technicianId");

  const save = useSave<AdminBookingDetail>({
    fail: "Could not assign. Please try again.",
    onDone: (b, message) => {
      toast.success(message);
      setOpen(false);
      onChanged(b);
    },
    onFail: (message, problem) => {
      // They marked that day as not available. Assign only if the admin says so.
      if (problem instanceof ApiError && problem.code === "technician_off") {
        if (window.confirm(message)) assign({ ...form.getValues(), acknowledgeOff: true });
      } else form.setError("root", { message });
    },
  });
  const assign = (v: z.output<typeof AssignInputSchema>) => save.send("POST", `/api/admin/bookings/${booking.id}/assign`, v);

  const submit = form.handleSubmit((v) => {
    // Only the owner ever sees another store's technician here. The job then earns for that store.
    const chosen = list?.find((t) => t.id === v.technicianId);
    if (
      chosen &&
      !chosen.sameStore &&
      !window.confirm(`${chosen.name} belongs to ${chosen.storeName}. The booking will move to ${chosen.storeName}, and that store earns from it. Continue?`)
    )
      return;
    assign(v);
  });

  const error = form.errors.technicianId?.message ?? form.errors.root?.message ?? (failed && !list ? "Could not load technicians" : undefined);

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        {booking.status === "NEW" ? "Confirm and assign technician" : assigned ? "Reassign or change arrival time" : "Assign technician"}
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium mb-1">Choose a technician</legend>
        {!list && !failed && <p className="text-sm text-muted-foreground">Loading technicians...</p>}
        {list?.length === 0 && <p className="text-sm text-muted-foreground">No active technicians yet. Add one under Technicians.</p>}
        {list?.map((t) => (
          <label key={t.id} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${selected === t.id ? "border-blue-700 bg-blue-50" : ""}`}>
            <input type="radio" className="mt-1 h-4 w-4" value={t.id} {...form.register("technicianId")} />
            <span className="grid gap-1">
              <span className="font-medium">
                {t.name} {t.isCurrent && <Badge tone="plain">Current</Badge>}
              </span>
              <span className="flex flex-wrap gap-1.5">
                <Badge tone={t.worksInDistrict ? "good" : "warn"}>
                  {t.worksInDistrict ? `Works in ${booking.district}` : `Not set for ${booking.district}`}
                </Badge>
                {!t.sameStore && <Badge tone="warn">{t.storeName}</Badge>}
                {t.isOffThatDay && <Badge tone="warn">Not available that day</Badge>}
                <Badge tone={t.handlesAppliance ? "good" : "warn"}>
                  {t.handlesAppliance
                    ? `Handles ${CATEGORY_LABELS[booking.applianceCategory]}`
                    : `Not listed for ${CATEGORY_LABELS[booking.applianceCategory]}`}
                </Badge>
                <Badge tone="plain">
                  {t.activeJobs} open {t.activeJobs === 1 ? "job" : "jobs"}
                </Badge>
                {t.jobsThatDay > 0 && <Badge tone="plain">{t.jobsThatDay} that day</Badge>}
                <Badge tone="plain">{t.rank.charAt(0) + t.rank.slice(1).toLowerCase()}</Badge>
                {t.ratingCount > 0 && <Badge tone="plain">{t.averageRating.toFixed(1)} rating</Badge>}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-1.5">
        <label htmlFor="arrival" className="text-sm font-medium">
          Arrival time (India time)
        </label>
        <Input type="datetime-local" {...form.bind("arrival", "arrivalAt")} />
        <FieldError id="arrival">{form.error("arrivalAt")}</FieldError>
        <p className="text-xs text-muted-foreground">
          The customer asked for {friendlyDay(booking.date)} at {slotLabel(booking.time)}. This is the time you are confirming.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.saving}>
          Back
        </Button>
        <Button type="submit" disabled={save.saving}>
          {save.saving ? "Saving..." : booking.status === "NEW" ? "Confirm and assign" : "Save"}
        </Button>
      </div>
      {booking.status !== "NEW" && booking.status !== "CONFIRMED" && (
        <p className="text-xs text-blue-800">This job has already started. Saving sends it back to Confirmed for the technician you choose.</p>
      )}
    </form>
  );
}
