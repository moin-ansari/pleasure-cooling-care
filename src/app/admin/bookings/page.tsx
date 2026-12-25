"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi } from "@/components/custom/data/useApi";
import { usePagedSearch } from "@/components/custom/data/usePagedSearch";
import AdminStatusBadge from "@/components/custom/admin/AdminStatusBadge";
import BookingCard from "@/components/custom/admin/BookingCard";
import SchedulePanel from "@/components/custom/admin/SchedulePanel";
import { CATEGORY_TAB_LABELS } from "@/components/custom/categoryIcons";
import { Chips, EmptyState, ListSkeleton, PageTitle, Pager, RowList, SearchBox } from "@/components/custom/admin/ui";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { BOOKING_GROUPS, BOOKING_GROUP_LABELS, type BookingGroup } from "@/constants/booking";
import { APPLIANCE_CATEGORIES, CATEGORY_LABELS, type CategoryFilter } from "@/constants/appliances";
import type { AdminBookingList } from "@/lib/domain/adminBookings";
import { rupees } from "@/lib/money";
import { slotLabel } from "@/lib/words";

export default function BookingsPage() {
  const router = useRouter();
  const [view, setView] = useState<"list" | "schedule">("list");
  const [group, setGroup] = useState<BookingGroup>("new");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const { query, setQuery, search, page, setPage } = usePagedSearch();

  const params = new URLSearchParams({ group, category, page: String(page), ...(search ? { q: search } : {}) });
  const { data } = useApi<AdminBookingList>(view === "list" ? `/api/admin/bookings?${params}` : null, { fail: "Could not load bookings" });

  const pick = (g: BookingGroup) => {
    setGroup(g);
    setPage(1);
  };

  const pickCategory = (c: CategoryFilter) => {
    setCategory(c);
    setPage(1);
  };

  return (
    <div>
      <PageTitle
        title="Bookings"
        sub={view === "list" && data ? `${data.total} ${BOOKING_GROUP_LABELS[group].toLowerCase()}` : undefined}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Chips<"list" | "schedule">
              look="switch"
              label="View"
              value={view}
              onChange={setView}
              options={[
                { key: "list", label: "List" },
                { key: "schedule", label: "Schedule" },
              ]}
            />
            <Button asChild size="sm">
              <Link href="/admin/bookings/new">
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> New
              </Link>
            </Button>
          </div>
        }
      />

      {view === "schedule" ? (
        <SchedulePanel />
      ) : (
        <>
          <div className="mb-3">
            <Chips
              look="tabs"
              label="Booking status"
              value={group}
              onChange={pick}
              options={BOOKING_GROUPS.map((g) => ({ key: g, label: BOOKING_GROUP_LABELS[g], count: data?.counts[g] }))}
            />
          </div>

          <div className="mb-3 grid gap-2 lg:flex lg:flex-wrap lg:items-center lg:justify-between">
            <SearchBox id="booking-search" label="Search bookings" placeholder="Search name, phone or reference" value={query} onChange={setQuery} />

            <Chips<CategoryFilter>
              label="Appliance"
              value={category}
              onChange={pickCategory}
              options={[
                { key: "all", label: "All" },
                ...APPLIANCE_CATEGORIES.map((c) => ({ key: c, label: CATEGORY_TAB_LABELS[c], count: data?.categoryCounts[c] })),
              ]}
            />
          </div>

          {!data ? (
            <ListSkeleton />
          ) : data.items.length === 0 ? (
            <EmptyState
              title={
                search
                  ? "No bookings match your search"
                  : category !== "all"
                    ? `No ${CATEGORY_TAB_LABELS[category].toLowerCase()} bookings here`
                    : "Nothing here yet"
              }
            />
          ) : (
            <>
              {/* Phone and tablet: a list, earliest visit first. */}
              <RowList className="lg:hidden">
                {data.items.map((b) => (
                  <li key={b.id}>
                    <BookingCard b={b} />
                  </li>
                ))}
              </RowList>

              {/* Large screens: a table. */}
              <div className="hidden overflow-hidden rounded-lg border bg-white lg:block">
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead className="w-[14%]">When</TableHead>
                      <TableHead className="w-[16%]">Customer</TableHead>
                      <TableHead className="w-[18%]">Service</TableHead>
                      <TableHead className="w-[14%]">Area</TableHead>
                      <TableHead className="w-[16%]">Technician</TableHead>
                      <TableHead className="w-[8%] text-right">Price</TableHead>
                      <TableHead className="w-[14%] pl-4 xl:pl-6">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((b) => {
                      return (
                        <TableRow
                          key={b.id}
                          className={`cursor-pointer ${b.isStale ? "bg-blue-50 hover:bg-blue-100" : ""}`}
                          onClick={() => router.push(`/admin/bookings/${b.id}`)}
                        >
                          <TableCell>
                            <div className="whitespace-nowrap font-medium">{friendlyDay(b.date)}</div>
                            <div className="text-xs text-slate-600">{slotLabel(b.time)}</div>
                          </TableCell>
                          <TableCell>
                            <Link href={`/admin/bookings/${b.id}`} className="block truncate font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                              {b.customerName}
                            </Link>
                            <div className="text-xs text-slate-600">{b.mobile}</div>
                          </TableCell>
                          <TableCell>
                            <div className="truncate">{b.serviceType}</div>
                            <div className="truncate text-xs text-slate-600">
                              {CATEGORY_LABELS[b.applianceCategory]}, {b.applianceSubType}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="truncate">{b.town}</div>
                            <div className="text-xs text-slate-600">{b.district}</div>
                          </TableCell>
                          <TableCell className="truncate">{b.technicianName ?? <span className="text-slate-600">Not assigned</span>}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">{rupees(b.price)}</TableCell>
                          <TableCell className="pl-4 xl:pl-6">
                            <AdminStatusBadge status={b.status} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {data && <Pager page={data.page} pageCount={data.pageCount} onPage={setPage} />}
        </>
      )}
    </div>
  );
}
