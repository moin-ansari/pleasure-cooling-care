"use client";
import React, { use } from "react";
import Link from "next/link";
import Image from "next/image";
import { Ban, CalendarOff, Pencil, Phone, Star } from "lucide-react";
import { MdWhatsapp } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import AdminStatusBadge from "@/components/custom/admin/AdminStatusBadge";
import { EmptyState, ListSkeleton, PageTitle, Panel, RowCard, StatStrip, StatTile } from "@/components/custom/admin/ui";
import { useApi } from "@/components/custom/data/useApi";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { rupees } from "@/lib/money";
import type { ProfileJob, TechnicianProfile } from "@/lib/domain/technicianProfile";
import { serviceLabel, slotLabel } from "@/lib/words";

const RANK_LABEL = { BRONZE: "Bronze", SILVER: "Silver", GOLD: "Gold", DIAMOND: "Diamond" } as const;
const RANK_STYLE = {
  BRONZE: "bg-amber-100 text-amber-900",
  SILVER: "bg-slate-200 text-slate-800",
  GOLD: "bg-yellow-100 text-yellow-900",
  DIAMOND: "bg-cyan-100 text-cyan-900",
} as const;

function JobRow({ j }: { j: ProfileJob }) {
  return (
    <RowCard href={`/admin/bookings/${j.id}`} tone={j.reassignRequested ? "alert" : undefined}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            {friendlyDay(j.date)}, {slotLabel(j.time)}
          </p>
          <p className="text-sm text-slate-900">{serviceLabel(j.serviceType, j.applianceCategory)}</p>
        </div>
        <AdminStatusBadge status={j.status} />
      </div>
      <p className="mt-0.5 text-sm text-slate-600">
        {j.customerName} · {j.town} · {j.bookingRef} · {rupees(j.amountCollected ?? j.price)}
      </p>
      {j.reassignRequested && <p className="mt-1 text-xs font-semibold text-red-700">Cannot attend. Needs someone else.</p>}
    </RowCard>
  );
}

export default function TechnicianProfilePage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { me } = useAdmin();
  const { data, status } = useApi<TechnicianProfile>(`/api/admin/technicians/${params.id}/profile`, { fail: "Could not load the technician", quiet: [404] });

  if (status === 404)
    return <PageTitle back={{ href: "/admin/technicians", label: "Team" }} title="Technician not found" sub="They may belong to another store." />;
  if (!data) return <ListSkeleton rows={3} />;

  const t = data.technician;
  const s = data.stats;

  return (
    <div>
      <PageTitle
        title={t.name}
        back={{ href: "/admin/technicians", label: "Team" }}
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/technicians/${t.id}/edit`}>
              <Pencil className="mr-1 h-4 w-4" aria-hidden="true" /> Edit
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-3 rounded-lg border bg-white p-3">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border bg-slate-100">
          {t.photo ? (
            <Image src={t.photo} alt="" fill sizes="64px" className="object-cover" unoptimized />
          ) : (
            <span className="flex h-full items-center justify-center text-xl font-semibold text-slate-400">{t.name[0]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${RANK_STYLE[t.rank]}`}>{RANK_LABEL[t.rank]}</span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-600">
              <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              {t.ratingCount > 0 ? `${t.averageRating.toFixed(1)} (${t.ratingCount})` : "No ratings yet"}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-xs font-medium ${t.isLocked ? "bg-red-100 text-red-800" : t.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}
            >
              {t.isLocked ? "Locked" : t.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {me?.isOwner && <strong className="font-medium text-slate-800">{t.storeName} · </strong>}
            {t.specializations.map((c) => CATEGORY_LABELS[c]).join(", ") || "No appliances set"}
          </p>
          <p className="text-sm text-slate-600">
            {t.phone} · {t.workEmail}
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <a href={`tel:+91${t.phone}`}>
            <Phone className="mr-1.5 h-4 w-4" aria-hidden="true" /> Call
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={`https://wa.me/91${t.phone}`} target="_blank" rel="noopener noreferrer">
            <MdWhatsapp className="mr-1.5 h-4 w-4" aria-hidden="true" /> WhatsApp
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/finance/technicians/${t.id}`}>Payments</Link>
        </Button>
      </div>

      <div className="mb-4">
        <StatStrip label="Numbers">
          <StatTile label="Jobs done" value={s.jobsDone} note={`${s.openJobs} open now`} />
          <StatTile label="This month" value={s.monthJobs} note={`${rupees(s.monthCollected)} collected`} />
          <StatTile label="Commission" value={rupees(s.monthCommission)} note="This month" />
          <StatTile
            label={s.balance > 0 ? "Owes the store" : "Balance"}
            value={rupees(Math.abs(s.balance))}
            note={s.balance > 0 ? "Still to pay in" : s.balance < 0 ? "Store owes them" : "Settled"}
            href={`/admin/finance/technicians/${t.id}`}
          />
        </StatStrip>
      </div>

      {data.offDays.length > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <CalendarOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Not available:</strong> {data.offDays.map((d) => friendlyDay(d)).join(", ")}
          </p>
        </div>
      )}

      <Panel title={`Coming up (${data.upcoming.length})`} flush className="mb-4">
        {data.upcoming.length === 0 ? (
          <EmptyState inside title="No open jobs" />
        ) : (
          <div className="divide-y">
            {data.upcoming.map((j) => (
              <JobRow key={j.id} j={j} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Recent jobs" flush className="mb-4">
        {data.recent.length === 0 ? (
          <EmptyState inside title="No finished jobs yet" />
        ) : (
          <div className="divide-y">
            {data.recent.map((j) => (
              <JobRow key={j.id} j={j} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Reviews" flush className="mb-4">
        {data.reviews.length === 0 ? (
          <EmptyState inside title="No reviews yet" />
        ) : (
          <ul className="divide-y">
            {data.reviews.map((r) => (
              <li key={r.id} className={`px-4 py-3 ${r.isPublic ? "" : "bg-slate-50"}`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-500" aria-label={`${r.rating} out of 5`}>
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                  </span>
                  <span className="text-slate-600">{friendlyDay(r.date)}</span>
                </div>
                {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  {r.customerName} · {r.serviceType}
                  {!r.isPublic && (
                    <span className="inline-flex items-center gap-0.5 text-red-700">
                      <Ban className="h-3 w-3" aria-hidden="true" /> hidden
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <p className="text-xs text-slate-600">
        ID document: {data.hasIdProof ? "on file" : "not added"}. Districts: {t.serviceAreaIds.length ? "set" : "none"}. Joined{" "}
        {new Date(t.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}.
      </p>
    </div>
  );
}
