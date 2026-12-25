"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { Stars } from "@/components/custom/seo/ReviewsSection";
import { Chips, EmptyState, ListSkeleton, PageTitle, RowList } from "@/components/custom/admin/ui";
import { CATEGORY_LABELS } from "@/constants/appliances";
import type { AdminReview } from "@/lib/domain/reviews";
import { serviceLabel } from "@/lib/words";

type Filter = "all" | "low" | "hidden";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "low", label: "1-2 stars" },
  { key: "hidden", label: "Hidden" },
];

export default function ReviewsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const { data: reviews } = useApi<AdminReview[]>(`/api/admin/reviews?filter=${filter}`, { fail: "Could not load reviews" });
  const save = useSave({ fail: "Could not update", onDone: (_, message) => toast.success(message) });
  const urlOf = (r: AdminReview) => `/api/admin/reviews/${r.id}`;
  const toggle = (r: AdminReview) => save.send("PUT", urlOf(r), { isPublic: !r.isPublic });

  return (
    <div>
      <PageTitle
        title="Reviews"
        sub="Shown on the website straight away. Hide one if it is abusive or not genuine. Hidden reviews do not count towards a technician's rating."
      />

      <div className="mb-3">
        <Chips look="tabs" label="Filter" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ key: f.key, label: f.label }))} />
      </div>

      {!reviews ? (
        <ListSkeleton rows={3} />
      ) : reviews.length === 0 ? (
        <EmptyState title="No reviews here" text={filter === "all" ? "Reviews appear here once a customer rates a completed job." : "Try another filter."} />
      ) : (
        <RowList>
          {reviews.map((r) => (
            <li key={r.id} className={`grid gap-1.5 px-4 py-3 ${r.isPublic ? "" : "bg-slate-50"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={r.rating} />
                <span className="text-sm text-slate-600">{friendlyDay(r.date)}</span>
              </div>
              {r.comment ? <p className="text-sm">{r.comment}</p> : <p className="text-sm text-muted-foreground">No comment</p>}
              <p className="text-sm text-slate-600">
                <span className="font-medium text-foreground">{r.customerName}</span> · {serviceLabel(r.serviceType, r.applianceCategory)} · Technician{" "}
                {r.technicianName} ·{" "}
                <Link href={`/admin/bookings/${r.bookingId}`} className="text-blue-700 underline">
                  {r.bookingRef}
                </Link>
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${r.isPublic ? "text-emerald-700" : "text-slate-600"}`}>
                  {r.isPublic ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                  {r.isPublic ? "Shown on the website" : "Hidden"}
                </span>
                <Button size="sm" variant="outline" onClick={() => toggle(r)} disabled={save.savingUrl === urlOf(r)}>
                  {save.savingUrl === urlOf(r) ? "Saving..." : r.isPublic ? "Hide" : "Show"}
                </Button>
              </div>
            </li>
          ))}
        </RowList>
      )}
    </div>
  );
}
