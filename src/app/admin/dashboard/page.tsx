"use client";
import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useApi } from "@/components/custom/data/useApi";
import BookingCard from "@/components/custom/admin/BookingCard";
import CitySwitcher from "@/components/custom/admin/CitySwitcher";
import { EmptyState, ListSkeleton, PageTitle, Panel, StatStrip, StatTile, Tag } from "@/components/custom/admin/ui";
import { UNASSIGNED_ALERT_MINUTES } from "@/constants/booking";
import { istDateString } from "@/lib/time";
import type { DashboardStats } from "@/lib/domain/adminBookings";
import { rupees } from "@/lib/money";

// One thing that waits for a person: how many, and what.
function Todo({ href, count, children }: { href: string; count: number; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-900 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700"
    >
      <span className="min-w-[1.5rem] rounded bg-red-600 px-1.5 text-center text-xs font-semibold leading-5 text-white">{count}</span>
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
    </Link>
  );
}

const shortDay = (date: string) => {
  const [month, day] = date.split("-").slice(-2).map(Number);
  return `${day} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1]}`;
};

function Bars({ data }: { data: DashboardStats["chart"] }) {
  const max = Math.max(1, ...data.map((d) => d.Bookings));
  return (
    <div>
      <div className="flex h-28 items-end gap-1" role="img" aria-label={`Bookings in the last 14 days: ${data.map((d) => d.Bookings).join(", ")}`}>
        {data.map((d, i) => (
          <div key={d.date} className="flex h-full flex-1 flex-col justify-end">
            <div
              className={`rounded-t-sm ${i === data.length - 1 ? "bg-blue-700" : "bg-blue-300"}`}
              style={{ height: `${Math.max(4, (d.Bookings / max) * 100)}%` }}
              title={`${shortDay(d.date)}: ${d.Bookings}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-600">
        <span>{data[0] && shortDay(data[0].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats } = useApi<DashboardStats>("/api/admin/dashboard", { fail: "Could not load the dashboard" });

  if (!stats) return <ListSkeleton rows={5} />;

  const day = new Date(`${istDateString()}T00:00:00+05:30`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
  const a = stats.attention;
  const hasAlerts = stats.unassignedStale > 0 || a.reassignRequests > 0 || a.delayed > 0 || a.pendingClaims > 0 || a.failedMessages > 0;
  const free = Math.max(stats.technicians.active - stats.technicians.busy, 0);

  return (
    <div className="grid gap-4">
      <div className="-mb-4">
        <PageTitle title="Home" sub={day} action={<CitySwitcher />} />
      </div>

      {hasAlerts && (
        <Panel title="Needs your attention" flush>
          <div className="divide-y">
            {stats.unassignedStale > 0 && (
              <Todo href="/admin/bookings" count={stats.unassignedStale}>
                new {stats.unassignedStale === 1 ? "booking has" : "bookings have"} waited over {UNASSIGNED_ALERT_MINUTES} minutes for a technician
              </Todo>
            )}
            {a.reassignRequests > 0 && (
              <Todo href="/admin/bookings" count={a.reassignRequests}>
                {a.reassignRequests === 1 ? "technician cannot" : "technicians cannot"} attend a job
              </Todo>
            )}
            {a.delayed > 0 && (
              <Todo href="/admin/bookings" count={a.delayed}>
                {a.delayed === 1 ? "job is" : "jobs are"} delayed
              </Todo>
            )}
            {a.pendingClaims > 0 && (
              <Todo href="/admin/warranty" count={a.pendingClaims}>
                guarantee {a.pendingClaims === 1 ? "claim needs" : "claims need"} a decision
              </Todo>
            )}
            {a.failedMessages > 0 && (
              <Todo href="/admin/notifications" count={a.failedMessages}>
                {a.failedMessages === 1 ? "message" : "messages"} failed to send
              </Todo>
            )}
          </div>
        </Panel>
      )}

      <StatStrip label="Today at a glance">
        <StatTile label="New bookings" value={stats.counts.new} note="Waiting for a technician" href="/admin/bookings" />
        <StatTile
          label="Active jobs"
          value={stats.counts.active}
          note={`${stats.technicians.busy} of ${stats.technicians.active} technicians busy`}
          href="/admin/bookings"
        />
        <StatTile
          label="Cash today"
          value={rupees(stats.today.collected)}
          note={`${stats.today.completed} done · ${stats.today.newBookings} new today`}
          href="/admin/finance"
        />
        <StatTile label="Cash this month" value={rupees(stats.month.collected)} note={`${stats.month.completed} jobs completed`} href="/admin/finance" />
      </StatStrip>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid content-start gap-4 lg:col-span-2">
          <Panel
            title={`Waiting for a technician (${stats.counts.new})`}
            flush
            action={
              <Link href="/admin/bookings" className="tap text-sm font-medium text-blue-700">
                See all
              </Link>
            }
          >
            {stats.newQueue.length === 0 ? (
              <EmptyState inside title="No new bookings waiting" text="New bookings appear here first." />
            ) : (
              <div className="divide-y">
                {stats.newQueue.map((b) => (
                  <BookingCard key={b.id} b={b} />
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title="Coming up"
            flush
            action={
              <Link href="/admin/bookings" className="tap text-sm font-medium text-blue-700">
                All jobs
              </Link>
            }
          >
            {stats.schedule.length === 0 ? (
              <EmptyState inside title="No confirmed jobs" text="Confirmed and running jobs show here by visit time." />
            ) : (
              <div className="divide-y">
                {stats.schedule.map((b) => (
                  <BookingCard key={b.id} b={b} overdue={b.isOverdue} />
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="grid content-start gap-4">
          <Panel
            title={`Team now · ${free} free`}
            flush
            action={
              <Link href="/admin/technicians" className="tap text-sm font-medium text-blue-700">
                Manage
              </Link>
            }
          >
            {stats.teamNow.length === 0 ? (
              <EmptyState inside title="No technicians yet" />
            ) : (
              <ul className="divide-y">
                {stats.teamNow.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/admin/technicians/${t.id}`}
                      className="flex min-h-[44px] items-center justify-between gap-2 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <span className="truncate">{t.name}</span>
                      <Tag tone={t.openJobs > 0 ? "grey" : "green"}>{t.openJobs > 0 ? `${t.openJobs} open` : "Free"}</Tag>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Bookings, last 14 days">
            <Bars data={stats.chart} />
            <p className="mt-3 text-xs text-slate-600">
              {stats.counts.completed} completed and {stats.counts.cancelled} cancelled, all time
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
