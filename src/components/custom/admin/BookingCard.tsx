"use client";
import React from "react";
import AdminStatusBadge from "@/components/custom/admin/AdminStatusBadge";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { RowCard, Tag } from "@/components/custom/admin/ui";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { CATEGORY_LABELS } from "@/constants/appliances";
import type { AdminBookingListItem } from "@/lib/domain/adminBookings";
import { rupees } from "@/lib/money";
import { placeLabel, serviceLabel, slotLabel } from "@/lib/words";

function waited(iso: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / 1440)} d`;
}

// One booking as a row: the visit time leads because that is what the admin plans around.
// `underTime`: the list already has the time as its heading.
export default function BookingCard({ b, overdue, underTime }: { b: AdminBookingListItem; overdue?: boolean; underTime?: boolean }) {
  const { me } = useAdmin();
  const alert = b.isStale || overdue || b.reassignRequested;
  // The owner sees which store a booking belongs to once there is more than one store.
  const showStore = !!me?.isOwner && new Set(me.cities.map((c) => c.id)).size > 1;
  return (
    <RowCard href={`/admin/bookings/${b.id}`} tone={alert ? "alert" : undefined}>
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold text-slate-900">
          {underTime ? b.customerName : `${friendlyDay(b.date)}, ${slotLabel(b.time)}`}
          {overdue && <Tag tone="red">Overdue</Tag>}
          {b.reassignRequested && <Tag tone="red">Cannot attend</Tag>}
        </p>
        <AdminStatusBadge status={b.status} />
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-3 text-sm">
        <p className="min-w-0 text-slate-900">{serviceLabel(b.serviceType, b.applianceCategory)}</p>
        <span className="shrink-0 font-medium text-slate-900">{rupees(b.price)}</span>
      </div>
      <p className="mt-0.5 text-sm text-slate-600">
        {!underTime && `${b.customerName}, `}
        {placeLabel(b.town, b.district)}
        {showStore && ` · ${b.storeName}`}
      </p>
      <p className="mt-0.5 text-sm text-slate-600">
        {b.technicianName ? `Technician: ${b.technicianName}` : "No technician yet"}
        {b.status === "NEW" && (
          <>
            {" · "}
            <span className={b.isStale ? "font-medium text-red-700" : ""}>waiting {waited(b.createdAt)}</span>
          </>
        )}
      </p>
    </RowCard>
  );
}
