"use client";
import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import BookingCard from "@/components/custom/admin/BookingCard";
import { useApi } from "@/components/custom/data/useApi";
import { EmptyState, ListSkeleton, RowList } from "@/components/custom/admin/ui";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { addDaysToDateString, istDateString } from "@/lib/time";
import type { Schedule } from "@/lib/domain/adminBookings";
import { slotLabel } from "@/lib/words";

const dayName = (date: string) => new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
const dayNumber = (date: string) => Number(date.slice(8, 10));

// One day at a time, by time slot, with a strip showing how busy the coming days are.
export default function SchedulePanel() {
  const today = istDateString();
  const [date, setDate] = useState(today);
  const { data } = useApi<Schedule>(`/api/admin/bookings/schedule?date=${date}`, { fail: "Could not load the schedule" });
  const [technician, setTechnician] = useState("");

  const technicians = useMemo(() => Array.from(new Set((data?.items ?? []).map((b) => b.technicianName).filter((n): n is string => !!n))).sort(), [data]);
  const items = (data?.items ?? []).filter((b) => !technician || (technician === "__none" ? !b.technicianName : b.technicianName === technician));

  // Same time slot together.
  const slots = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const b of items) map.set(b.time, [...(map.get(b.time) ?? []), b]);
    return Array.from(map.entries());
  }, [items]);

  const days = data?.days ?? [];

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-4 sm:justify-start">
        <button
          type="button"
          onClick={() => setDate(addDaysToDateString(date, -1))}
          aria-label="Previous day"
          className="flex h-10 w-10 items-center justify-center rounded-md border bg-white hover:bg-slate-50"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="text-center sm:min-w-[9rem]" aria-live="polite">
          <p className="font-semibold text-slate-900">{friendlyDay(date)}</p>
          <p className="text-xs text-slate-600">
            {date === today ? (
              ""
            ) : (
              <button className="text-blue-700 underline" onClick={() => setDate(today)}>
                Back to today
              </button>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDate(addDaysToDateString(date, 1))}
          aria-label="Next day"
          className="flex h-10 w-10 items-center justify-center rounded-md border bg-white hover:bg-slate-50"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {days.length > 0 && (
        <div className="grid grid-cols-7 gap-1 lg:grid-cols-[repeat(14,minmax(0,1fr))]" role="group" aria-label="Pick a day">
          {days.map((d) => {
            const active = d.date === date;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setDate(d.date)}
                aria-pressed={active}
                aria-label={`${friendlyDay(d.date)}, ${d.count} ${d.count === 1 ? "job" : "jobs"}`}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-md border text-xs ${active ? "border-blue-700 bg-blue-700 text-white" : d.date === today ? "border-blue-300 bg-blue-50" : "bg-white"}`}
              >
                <span className={active ? "text-blue-100" : "text-slate-600"}>{dayName(d.date)}</span>
                <span className="text-sm font-semibold">{dayNumber(d.date)}</span>
                <span
                  className={`mt-0.5 h-1.5 min-w-[6px] rounded-full px-1 text-[9px] leading-[6px] ${d.count === 0 ? "" : active ? "bg-white" : d.count >= 5 ? "bg-blue-900" : d.count >= 3 ? "bg-blue-600" : "bg-blue-300"}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      )}

      {technicians.length > 0 && (
        <div className="grid gap-1 sm:max-w-xs">
          <label htmlFor="schedule-tech" className="text-xs font-medium text-slate-700">
            Technician
          </label>
          <select
            id="schedule-tech"
            value={technician}
            onChange={(e) => setTechnician(e.target.value)}
            className="h-10 rounded-md border bg-white px-3 text-sm"
          >
            <option value="">All technicians</option>
            <option value="__none">Not assigned yet</option>
            {technicians.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}

      {!data ? (
        <ListSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState title="Nothing planned for this day" text={data.items.length > 0 ? "No jobs match this technician." : undefined} />
      ) : (
        <div className="grid gap-4">
          {slots.map(([slot, list]) => (
            <section key={slot} aria-label={slotLabel(slot)}>
              <h3 className="mb-1.5 flex items-center gap-2 text-base font-semibold text-slate-900">
                {slotLabel(slot)}
                <span className="text-xs font-normal text-slate-600">
                  {list.length} {list.length === 1 ? "job" : "jobs"}
                </span>
              </h3>
              <RowList>
                {list.map((b) => (
                  <li key={b.id}>
                    <BookingCard b={b} underTime />
                  </li>
                ))}
              </RowList>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
