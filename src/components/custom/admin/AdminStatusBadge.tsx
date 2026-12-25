import React from "react";
import { ADMIN_STATUS_LABELS, type BookingStatusValue } from "@/constants/booking";

// The same colours the customer sees on the tracking page.
const STYLE: Record<BookingStatusValue, string> = {
  NEW: "bg-blue-100 text-blue-800",
  CONFIRMED: "bg-green-100 text-green-800",
  ARRIVING: "bg-amber-100 text-amber-800",
  WORKING: "bg-amber-100 text-amber-800",
  DELAYED: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-slate-200 text-slate-700",
};

export default function AdminStatusBadge({ status }: { status: BookingStatusValue }) {
  return (
    <span className={`inline-flex shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium leading-5 ${STYLE[status]}`}>
      {ADMIN_STATUS_LABELS[status]}
    </span>
  );
}
