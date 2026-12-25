"use client";
import React, { use, useState } from "react";
import Link from "next/link";
import LedgerForm from "@/components/custom/admin/LedgerForm";
import { useApi } from "@/components/custom/data/useApi";
import { EmptyState, ListSkeleton, PageTitle, Pager, Panel, RowList } from "@/components/custom/admin/ui";
import { rupees } from "@/lib/money";
import type { TechnicianLedger } from "@/lib/domain/finance";

const TYPE_LABEL: Record<string, string> = {
  COMMISSION_OWED: "Commission",
  OFFICE_PAYMENT: "Paid at office",
  PAYOUT: "Deducted from payout",
  ADJUSTMENT: "Adjustment",
};

const KINDS = [
  { value: "OFFICE_PAYMENT", label: "Technician paid at the office" },
  { value: "PAYOUT", label: "Deducted from a payout" },
  { value: "ADJUSTMENT", label: "Adjustment (add or subtract)" },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function TechnicianLedgerPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const [page, setPage] = useState(1);
  const url = `/api/admin/finance/technicians/${params.id}`;
  const { data: ledger } = useApi<TechnicianLedger>(`${url}?page=${page}`, { fail: "Could not load", keepPrevious: true });

  if (!ledger) return <ListSkeleton rows={3} />;

  return (
    <div>
      <PageTitle title={ledger.technician.name} back={{ href: "/admin/finance", label: "Money" }} sub={ledger.technician.phone} />

      <div className="mb-4 rounded-lg border bg-white px-4 py-3">
        <p className="text-sm text-slate-600">{ledger.balance > 0 ? "Owes the office" : ledger.balance < 0 ? "Office owes them" : "Settled"}</p>
        <p className="text-2xl font-semibold text-slate-900">{rupees(Math.abs(ledger.balance))}</p>
      </div>

      <Panel title="Record a payment" className="mb-4">
        <LedgerForm
          url={`${url}/entries`}
          kinds={KINDS}
          effects={{ add: "Technician owes more", subtract: "Technician owes less" }}
          onRecorded={() => setPage(1)}
        />
      </Panel>

      <h2 className="mb-2 text-base font-semibold text-slate-800">History</h2>
      {ledger.items.length === 0 ? (
        <EmptyState title="Nothing yet" text="Commission appears here when a job is completed." />
      ) : (
        <RowList>
          {ledger.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{TYPE_LABEL[i.type]}</p>
                <p className="text-sm text-slate-600">
                  {when(i.createdAt)}
                  {i.bookingId && (
                    <>
                      {" · "}
                      <Link href={`/admin/bookings/${i.bookingId}`} className="text-blue-700 underline">
                        {i.bookingRef}
                      </Link>
                    </>
                  )}
                </p>
                {i.note && <p className="text-sm text-slate-600">{i.note}</p>}
              </div>
              <p className={`shrink-0 text-sm font-semibold ${i.amount < 0 ? "text-emerald-700" : "text-slate-900"}`}>
                {i.amount < 0 ? "-" : "+"}
                {rupees(Math.abs(i.amount))}
              </p>
            </li>
          ))}
        </RowList>
      )}

      <Pager page={page} pageCount={ledger.pageCount} onPage={setPage} />
    </div>
  );
}
