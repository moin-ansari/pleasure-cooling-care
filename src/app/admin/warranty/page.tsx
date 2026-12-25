"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Clock, PhoneCall, ShieldCheck, ShieldX, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { useZodForm } from "@/components/custom/data/useZodForm";
import Field, { FieldError } from "@/components/custom/admin/Field";
import { Chips, EmptyState, ListSkeleton, PageTitle, RowList } from "@/components/custom/admin/ui";
import { CATEGORY_LABELS } from "@/constants/appliances";
import type { AssignableTechnician } from "@/lib/domain/adminBookings";
import { ApproveClaimSchema, RejectClaimSchema } from "@/schema/warranty";
import type { ClaimItem, ClaimStatusValue } from "@/lib/domain/warranty";
import { serviceLabel } from "@/lib/words";

const FILTERS: { key: ClaimStatusValue; label: string }[] = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Declined" },
];

const REJECT_REASONS = ["Not related to our work", "Outside the guarantee terms", "Already fixed", "Could not reach the customer"];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function ApproveForm({ claim, onClose }: { claim: ClaimItem; onClose: () => void }) {
  const originalUsable = !!claim.technician?.isActive;
  const { data: technicians = [] } = useApi<AssignableTechnician[]>(originalUsable ? null : `/api/admin/bookings/${claim.originalBookingId}/assignable`);
  const form = useZodForm(ApproveClaimSchema, { arrivalAt: "", technicianId: undefined });
  const save = useSave({
    fail: "Could not save",
    onDone: (_, message) => toast.success(message),
    onFail: (message) => form.setError("root", { message }),
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.send("POST", `/api/admin/warranty-claims/${claim.id}/approve`, v))}
      className="grid gap-2 border-t pt-2.5"
      noValidate
    >
      <label htmlFor={`arrival-${claim.id}`} className="text-xs font-medium">
        When will the technician visit?
      </label>
      <Input type="datetime-local" className="h-10" {...form.bind(`arrival-${claim.id}`, "arrivalAt")} />
      <FieldError id={`arrival-${claim.id}`}>{form.error("arrivalAt")}</FieldError>
      {!originalUsable && (
        <Field id={`tech-${claim.id}`} label="The original technician is not available. Choose another." labelClass="text-xs font-medium">
          <select
            {...form.bind(`tech-${claim.id}`, "technicianId", { setValueAs: (v) => v || undefined })}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            <option value="">Choose a technician</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.activeJobs} open jobs)
              </option>
            ))}
          </select>
        </Field>
      )}
      <FieldError>{form.errors.root?.message}</FieldError>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={save.saving}>
          Back
        </Button>
        <Button type="submit" size="sm" disabled={save.saving || !form.watch("arrivalAt")}>
          {save.saving ? "Saving..." : "Approve and book free re-service"}
        </Button>
      </div>
    </form>
  );
}

function RejectForm({ claim, onClose }: { claim: ClaimItem; onClose: () => void }) {
  const form = useZodForm(RejectClaimSchema, { reason: "" });
  const reason = form.watch("reason");
  const save = useSave({
    fail: "Could not save",
    onDone: (_, message) => toast.success(message),
    onFail: (message) => form.setError("root", { message }),
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.send("POST", `/api/admin/warranty-claims/${claim.id}/reject`, v))}
      className="grid gap-2 border-t pt-2.5"
      noValidate
    >
      <label htmlFor={`reason-${claim.id}`} className="text-xs font-medium">
        Reason (sent to the customer)
      </label>
      <Input className="h-10" maxLength={200} {...form.bind(`reason-${claim.id}`, "reason")} />
      <Chips label="Quick reasons" value={reason} onChange={(v) => form.setValue("reason", v)} options={REJECT_REASONS.map((r) => ({ key: r, label: r }))} />
      <FieldError>{form.error("reason") ?? form.errors.root?.message}</FieldError>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={save.saving}>
          Back
        </Button>
        <Button type="submit" size="sm" disabled={save.saving || reason.trim().length < 3}>
          {save.saving ? "Saving..." : "Decline claim"}
        </Button>
      </div>
    </form>
  );
}

function ClaimCard({ claim }: { claim: ClaimItem }) {
  const [mode, setMode] = useState<"none" | "approve" | "reject">("none");
  const STATUS_STYLE: Record<ClaimStatusValue, { badge: string; label: string; Icon: React.ElementType }> = {
    PENDING: { badge: "bg-amber-100 text-amber-800", label: "Waiting", Icon: Clock },
    APPROVED: { badge: "bg-emerald-100 text-emerald-800", label: "Approved", Icon: ShieldCheck },
    REJECTED: { badge: "bg-slate-100 text-slate-700", label: "Declined", Icon: ShieldX },
  };
  const st = STATUS_STYLE[claim.status];

  return (
    <li className="grid gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            {serviceLabel(claim.serviceType, claim.applianceCategory)} <span className="font-normal text-slate-600">in {claim.town}</span>
          </p>
          <Link href={`/admin/bookings/${claim.originalBookingId}`} className="text-sm text-blue-700 hover:underline">
            {claim.bookingRef}
          </Link>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${st.badge}`}>
          <st.Icon className="h-3 w-3" aria-hidden="true" /> {st.label}
        </span>
      </div>

      <p className="rounded-md bg-slate-50 p-2.5 text-sm">&ldquo;{claim.issueDescription}&rdquo;</p>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm lg:grid-cols-[auto_1fr_auto_1fr]">
        <dt className="text-muted-foreground">Customer</dt>
        <dd className="flex items-center gap-1.5">
          {claim.customerName}
          <a className="inline-flex items-center gap-0.5 whitespace-nowrap text-blue-700" href={`tel:+91${claim.mobile}`}>
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" /> {claim.mobile}
          </a>
        </dd>
        <dt className="text-muted-foreground">Technician</dt>
        <dd className="flex items-center gap-1">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          {claim.technician ? `${claim.technician.name}${claim.technician.isActive ? "" : " (not active)"}` : "-"}
        </dd>
        <dt className="text-muted-foreground">Completed</dt>
        <dd>{claim.completedAt ? when(claim.completedAt) : "-"}</dd>
        <dt className="text-muted-foreground">Guarantee until</dt>
        <dd>{claim.warrantyExpiresAt ? when(claim.warrantyExpiresAt) : "-"}</dd>
        <dt className="text-muted-foreground">Claimed</dt>
        <dd>{when(claim.createdAt)}</dd>
        {claim.rejectReason && (
          <>
            <dt className="text-muted-foreground">Declined because</dt>
            <dd>{claim.rejectReason}</dd>
          </>
        )}
        {claim.freeBooking && (
          <>
            <dt className="text-muted-foreground">Free re-service</dt>
            <dd>
              <Link href={`/admin/bookings/${claim.freeBooking.id}`} className="text-blue-700 hover:underline">
                {claim.freeBooking.bookingRef}
              </Link>
            </dd>
          </>
        )}
      </dl>

      {claim.status === "PENDING" && mode === "none" && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setMode("approve")}>
            Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMode("reject")}>
            Decline
          </Button>
        </div>
      )}

      {mode === "approve" && <ApproveForm claim={claim} onClose={() => setMode("none")} />}
      {mode === "reject" && <RejectForm claim={claim} onClose={() => setMode("none")} />}
    </li>
  );
}

export default function WarrantyPage() {
  const [filter, setFilter] = useState<ClaimStatusValue>("PENDING");
  const { data: claims } = useApi<ClaimItem[]>(`/api/admin/warranty-claims?status=${filter}`, { fail: "Could not load claims" });

  return (
    <div>
      <PageTitle title="Guarantee claims" sub="A free re-service, requested from the customer's tracking page" />

      <div className="mb-3">
        <Chips look="tabs" label="Status" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ key: f.key, label: f.label }))} />
      </div>

      {!claims ? (
        <ListSkeleton rows={3} />
      ) : claims.length === 0 ? (
        <EmptyState title="No claims here" text={filter === "PENDING" ? "New guarantee claims will show up here first." : "Try another status."} />
      ) : (
        <RowList>
          {claims.map((c) => (
            <ClaimCard key={c.id} claim={c} />
          ))}
        </RowList>
      )}
    </div>
  );
}
