"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import RangeSelector, { rangeQuery, type RangeValue } from "@/components/custom/admin/RangeSelector";
import { EmptyState, ListSkeleton, PageTitle, Panel, RowCard, StatStrip, StatTile, Tag } from "@/components/custom/admin/ui";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi } from "@/components/custom/data/useApi";
import { istDateString } from "@/lib/time";
import { rupees } from "@/lib/money";
import type { FinanceSummary } from "@/lib/domain/finance";

const jobs = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;

export default function FinancePage() {
  const today = istDateString();
  const [range, setRange] = useState<RangeValue>({ preset: "this_month", from: today, to: today });
  const { me } = useAdmin();
  const { data } = useApi<{ summary: FinanceSummary }>(`/api/admin/finance/summary?${rangeQuery(range)}`, { fail: "Could not load finance" });
  const summary = data?.summary;

  return (
    <div>
      <PageTitle
        title="Money"
        action={
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/finance/expenses">Expenses</Link>
          </Button>
        }
      />

      <div className="mb-3">
        <RangeSelector value={range} onChange={setRange} />
      </div>

      {!summary ? (
        <ListSkeleton rows={4} />
      ) : (
        <div className="grid gap-4">
          {/* Reads as a sum: income, less costs, less ads, leaves the profit. */}
          <StatStrip label="Profit for this period">
            <StatTile
              label={summary.viewer === "OWNER" ? "Your income" : "Your share"}
              value={rupees(summary.income)}
              note={`Of ${rupees(summary.commissionEarned)} technicians paid`}
            />
            <StatTile label="Expenses" value={rupees(summary.expenses)} note="See every entry" href="/admin/finance/expenses" />
            <StatTile
              label="Ad spend"
              value={rupees(summary.adSpend)}
              note={
                summary.ads.costPerAdBooking !== null
                  ? `${rupees(summary.ads.costPerAdBooking)} per ad booking · ${summary.ads.bookingsFromAds}/${summary.ads.totalBookings} from ads`
                  : `${summary.ads.bookingsFromAds}/${summary.ads.totalBookings} bookings from ads`
              }
              href="/admin/finance/expenses"
            />
            <StatTile
              label="Profit"
              value={rupees(summary.profit)}
              note={summary.viewer === "OWNER" ? "Income less expenses and ads" : "Your share less store costs"}
              bad={summary.profit < 0}
            />
          </StatStrip>

          <StatStrip label="Cash and money owed">
            <StatTile
              label="Cash collected"
              value={rupees(summary.sales.collected)}
              note={`${jobs(summary.sales.jobs)} · parts ${rupees(summary.sales.parts)}`}
            />
            <StatTile label="Technicians owe" value={rupees(summary.outstandingCommission)} note="Still to pay in to the store" />
            {summary.stores.some((s) => !s.isMain) && (
              <StatTile
                label={summary.viewer === "OWNER" ? "Stores owe you" : "Your store owes the owner"}
                value={rupees(summary.owedToOwner)}
                note="Owner's share not yet paid"
                href={summary.viewer === "OWNER" ? "/admin/stores" : me?.store ? `/admin/stores/${me.store.id}` : undefined}
              />
            )}
          </StatStrip>

          {(summary.viewer === "OWNER" ? summary.stores.length > 1 : summary.stores.some((s) => !s.isMain)) && (
            <Panel title="By store" flush>
              <ul className="divide-y">
                {summary.stores.map((s) => (
                  <li key={s.storeId} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {s.name} {s.isMain && <Tag tone="blue">Yours</Tag>}
                      </p>
                      {!s.isMain && s.owesOwner > 0 && <span className="shrink-0 text-sm font-semibold text-slate-900">Owes {rupees(s.owesOwner)}</span>}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {jobs(s.jobs)} {s.jobs > 0 && <> · technicians paid {rupees(s.commission)}</>}
                      {!s.isMain && s.jobs > 0 && (
                        <>
                          {" "}
                          · owner {rupees(s.ownerShare)} · store keeps {rupees(s.storeKeeps)}
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="By technician" flush>
            {summary.technicians.length === 0 ? (
              <EmptyState inside title="Nothing in this period" text="Completed jobs and payments will show here." />
            ) : (
              <>
                <div className="divide-y lg:hidden">
                  {summary.technicians.map((t) => (
                    <RowCard key={t.technicianId} href={`/admin/finance/technicians/${t.technicianId}`}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{t.name}</p>
                        <p className={`shrink-0 text-sm font-medium ${t.balance > 0 ? "text-slate-900" : "text-slate-600"}`}>
                          {t.balance > 0 ? `Owes ${rupees(t.balance)}` : rupees(t.balance)}
                        </p>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {jobs(t.jobs)} · collected {rupees(t.collected)} · commission {rupees(t.commission)}
                      </p>
                    </RowCard>
                  ))}
                </div>
                <div className="hidden lg:block">
                  <Table className="table-fixed">
                    <TableHeader>
                      <TableRow className="bg-slate-50 hover:bg-slate-50">
                        <TableHead className="w-[30%]">Technician</TableHead>
                        <TableHead className="w-[10%] text-right">Jobs</TableHead>
                        <TableHead className="w-[20%] text-right">Cash collected</TableHead>
                        <TableHead className="w-[20%] text-right">Commission</TableHead>
                        <TableHead className="w-[20%] text-right">Owes you now</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {summary.technicians.map((t) => (
                        <TableRow key={t.technicianId}>
                          <TableCell className="font-medium">
                            <Link href={`/admin/finance/technicians/${t.technicianId}`} className="hover:underline">
                              {t.name}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right">{t.jobs}</TableCell>
                          <TableCell className="text-right">{rupees(t.collected)}</TableCell>
                          <TableCell className="text-right">{rupees(t.commission)}</TableCell>
                          <TableCell className="text-right font-medium">{rupees(t.balance)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </Panel>

          <p className="text-xs text-slate-600">
            Commission terms are per store, on the{" "}
            <Link href="/admin/stores" className="text-blue-700 underline">
              Stores
            </Link>{" "}
            screen.
          </p>
        </div>
      )}
    </div>
  );
}
