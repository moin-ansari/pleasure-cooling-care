"use client";
import React, { use, useState } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import LedgerForm from "@/components/custom/admin/LedgerForm";
import { useApi } from "@/components/custom/data/useApi";
import { EmptyState, ListSkeleton, PageTitle, Pager, Panel, RowList } from "@/components/custom/admin/ui";
import { rupees } from "@/lib/money";
import type { StoreLedger } from "@/lib/domain/finance";

const TYPE_LABEL: Record<string, string> = { OWNER_SHARE_OWED: "Owner's share of a job", STORE_PAYMENT: "Paid to the owner", ADJUSTMENT: "Adjustment" };
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// What a store owes the owner: the owner's share of every job, less what the store has paid.
export default function StoreLedgerPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { me } = useAdmin();
  const isOwner = me?.isOwner ?? false;
  const [page, setPage] = useState(1);
  const url = `/api/admin/stores/${params.id}/ledger`;
  const { data: ledger, status } = useApi<StoreLedger>(`${url}?page=${page}`, { fail: "Could not load", quiet: [404], keepPrevious: true });

  if (status === 404) return <PageTitle back={{ href: "/admin/stores", label: "Stores" }} title="Store not found" />;
  if (!ledger) return <ListSkeleton rows={3} />;

  return (
    <div>
      <PageTitle title={ledger.store.name} back={{ href: "/admin/stores", label: "Stores" }} />

      <div className="mb-4 rounded-lg border bg-white px-4 py-3">
        <p className="text-sm text-slate-600">
          {ledger.balance > 0
            ? isOwner
              ? "Owes you"
              : "Your store owes the owner"
            : ledger.balance < 0
              ? isOwner
                ? "You owe the store"
                : "The owner owes your store"
              : "Settled"}
        </p>
        <p className="text-2xl font-semibold text-slate-900">{rupees(Math.abs(ledger.balance))}</p>
      </div>

      {isOwner && (
        <Panel title="Record" className="mb-4">
          <LedgerForm
            url={url}
            kinds={[
              { value: "PAYMENT", label: "The store paid me" },
              { value: "ADJUSTMENT", label: "Adjustment (add or subtract)" },
            ]}
            effects={{ add: "The store owes me more", subtract: "The store owes me less" }}
            onRecorded={() => setPage(1)}
          />
        </Panel>
      )}

      <h2 className="mb-2 text-base font-semibold text-slate-800">History</h2>
      {ledger.items.length === 0 ? (
        <EmptyState title="Nothing yet" text="The owner's share appears here when a job is completed." />
      ) : (
        <RowList>
          {ledger.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{TYPE_LABEL[i.type]}</p>
                <p className="text-sm text-slate-600">
                  {when(i.createdAt)}
                  {i.bookingId && isOwner && (
                    <>
                      {" · "}
                      <Link href={`/admin/bookings/${i.bookingId}`} className="text-blue-700 underline">
                        {i.bookingRef}
                      </Link>
                    </>
                  )}
                  {i.bookingId && !isOwner && <> · {i.bookingRef}</>}
                </p>
                {i.note && i.type !== "OWNER_SHARE_OWED" && i.note !== TYPE_LABEL[i.type] && <p className="text-sm text-slate-600">{i.note}</p>}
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
