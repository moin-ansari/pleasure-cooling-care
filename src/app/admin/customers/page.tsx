"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { usePagedSearch } from "@/components/custom/data/usePagedSearch";
import { Chips, EmptyState, ListSkeleton, PageTitle, Pager, RowCard, RowList, SearchBox, Tag } from "@/components/custom/admin/ui";
import { rupees } from "@/lib/money";
import type { BlockedItem, CustomerList } from "@/lib/domain/customers";

// On large screens every row lines up in columns.
const COLUMNS = "lg:grid lg:grid-cols-[minmax(0,2fr)_1fr_5rem_6rem_8rem] lg:gap-4";

type View = "all" | "blocked";
const when = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function CustomersPage() {
  const { me } = useAdmin();
  const isOwner = me?.isOwner ?? false;
  const [view, setView] = useState<View>("all");
  const { query, setQuery, search, page, setPage } = usePagedSearch();

  const params = new URLSearchParams({ page: String(page), ...(search ? { q: search } : {}) });
  const { data } = useApi<CustomerList>(view === "all" ? `/api/admin/customers?${params}` : null, { fail: "Could not load customers" });
  const { data: blocked } = useApi<BlockedItem[]>(view === "blocked" ? "/api/admin/customers/blocked" : null, { fail: "Could not load blocked numbers" });

  const release = useSave({ fail: "Could not unblock", onDone: (_, message) => toast.success(message) });
  const unblock = (mobile: string) => {
    if (window.confirm(`Let ${mobile} book again?`)) release.send("DELETE", `/api/admin/customers/${mobile}/block`);
  };

  return (
    <div>
      <PageTitle title="Customers" sub={view === "all" && data ? `${data.total} ${data.total === 1 ? "customer" : "customers"}` : undefined} />

      {isOwner && (
        <div className="mb-3">
          <Chips<View>
            look="tabs"
            label="Show"
            value={view}
            onChange={setView}
            options={[
              { key: "all", label: "All customers" },
              { key: "blocked", label: "Blocked numbers", count: blocked?.length },
            ]}
          />
        </div>
      )}

      {view === "all" ? (
        <>
          <div className="mb-3">
            <SearchBox id="customer-search" label="Search customers" placeholder="Search name or phone" value={query} onChange={setQuery} />
          </div>

          {!data ? (
            <ListSkeleton />
          ) : data.items.length === 0 ? (
            <EmptyState
              title={search ? "No customers match your search" : "No customers yet"}
              text={search ? undefined : "Customers appear here after their first booking."}
            />
          ) : (
            <RowList>
              <li className={`hidden bg-slate-50 py-2.5 pl-4 pr-10 text-xs font-medium text-slate-600 ${COLUMNS}`} aria-hidden="true">
                <span>Customer</span>
                <span>Phone</span>
                <span className="text-right">Bookings</span>
                <span className="text-right">Paid</span>
                <span className="text-right">Last booking</span>
              </li>
              {data.items.map((c) => (
                <li key={c.mobile}>
                  <RowCard href={`/admin/customers/${c.mobile}`}>
                    <div className={`flex flex-wrap items-baseline gap-x-2 text-sm text-slate-600 ${COLUMNS}`}>
                      <span className="flex w-full items-center gap-2 font-medium text-slate-900 lg:w-auto">
                        <span className="truncate">{c.name}</span>
                        {c.isBlocked && (
                          <Tag tone="red">
                            <Ban className="h-3 w-3" aria-hidden="true" /> Blocked
                          </Tag>
                        )}
                      </span>
                      <span className="w-full lg:w-auto">{c.mobile}</span>
                      <span className="lg:text-right">
                        {c.bookings} <span className="lg:hidden">{c.bookings === 1 ? "booking" : "bookings"}</span>
                      </span>
                      <span className="lg:text-right">
                        <span className="lg:hidden">paid </span>
                        {rupees(c.spent)}
                      </span>
                      <span className="lg:text-right">
                        <span className="lg:hidden">last </span>
                        {when(c.lastBookingAt)}
                      </span>
                    </div>
                  </RowCard>
                </li>
              ))}
            </RowList>
          )}

          {data && <Pager page={data.page} pageCount={data.pageCount} onPage={setPage} />}
        </>
      ) : !blocked ? (
        <ListSkeleton rows={2} />
      ) : blocked.length === 0 ? (
        <EmptyState title="No blocked numbers" text="To block a number, open the customer and choose Block. Blocked numbers cannot book." />
      ) : (
        <RowList>
          {blocked.map((b) => (
            <li key={b.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{b.name ?? b.mobile}</p>
                  <p className="text-xs text-slate-600">
                    {b.mobile} · blocked {when(b.createdAt)}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => unblock(b.mobile)}>
                  Unblock
                </Button>
              </div>
              {b.reason && <p className="mt-1 text-sm text-slate-700">{b.reason}</p>}
              {b.name && (
                <Link href={`/admin/customers/${b.mobile}`} className="mt-1 inline-block text-xs text-blue-700 underline">
                  Open customer
                </Link>
              )}
            </li>
          ))}
        </RowList>
      )}
    </div>
  );
}
