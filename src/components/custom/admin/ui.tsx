"use client";
import React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import Waiting from "@/components/custom/data/Waiting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// The shared pieces of every admin screen. The look is a work desk: white areas with thin lines, tables and lists instead of
// separate boxes, and solid blue only for the main thing to do on a screen.

export function PageTitle({
  title,
  sub,
  action,
  back,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  // The screen this one was opened from.
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-4">
      {back && (
        <Link href={back.href} className="mb-1 inline-flex min-h-6 items-center gap-1 text-sm text-blue-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
        </Link>
      )}
      {/* On a very narrow phone the buttons drop below, so the title never breaks inside a word. */}
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-min max-w-full flex-1 [overflow-wrap:break-word]">
          <h1 className="text-xl font-semibold leading-7 text-slate-900 md:text-2xl">{title}</h1>
          {sub && <p className="mt-0.5 max-w-4xl text-sm text-slate-600">{sub}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  flush,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  // For a list or table that reaches the edges.
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-lg border bg-white ${className}`}>
      {(title || action) && (
        <div className="flex min-h-[44px] items-center justify-between gap-2 border-b px-4 py-2">
          {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

// Numbers side by side in one strip, divided by thin lines.
export function StatStrip({ children, label }: { children: React.ReactNode; label: string }) {
  const tiles = React.Children.toArray(children);
  const columns = tiles.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <div role="group" aria-label={label} className={`grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-slate-200 ${columns}`}>
      {tiles.map((tile, i) => (
        <div key={i} className={tiles.length === 3 && i === 2 ? "col-span-2 lg:col-span-1" : ""}>
          {tile}
        </div>
      ))}
    </div>
  );
}

export function StatTile({ label, value, note, href, bad }: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string; bad?: boolean }) {
  // A long amount gets smaller letters rather than breaking in the middle of the number.
  const long = typeof value === "string" && value.length > 9;
  const cls = "block h-full bg-white px-4 py-3";
  const body = (
    <>
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className={`mt-0.5 whitespace-nowrap font-semibold leading-8 ${bad ? "text-red-700" : "text-slate-900"} ${long ? "text-lg sm:text-2xl" : "text-2xl"}`}>
        {value}
      </p>
      {note && <p className="text-xs leading-snug text-slate-600">{note}</p>}
    </>
  );
  return href ? (
    <Link
      href={href}
      className={`${cls} hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

// "tabs": the parts of one list, with counts. "switch": two ways to look at a screen. "filter": narrows what is shown.
type ChipsLook = "tabs" | "switch" | "filter";
const LOOKS: Record<ChipsLook, { group: string; button: string; on: string; off: string }> = {
  tabs: {
    group: "flex gap-4 overflow-x-auto border-b sm:gap-6",
    button: "-mb-px min-h-[40px] shrink-0 border-b-2 text-sm font-medium",
    on: "border-blue-700 text-blue-700",
    off: "border-transparent text-slate-600 hover:text-slate-900",
  },
  switch: {
    group: "inline-flex rounded-md border bg-slate-100 p-0.5",
    button: "min-h-[34px] rounded px-3 text-sm font-medium",
    on: "bg-white text-slate-900 shadow-sm",
    off: "text-slate-600 hover:text-slate-900",
  },
  filter: {
    group: "flex flex-wrap gap-1.5",
    button: "min-h-[34px] rounded-md border px-2.5 text-sm font-medium sm:px-3",
    on: "border-blue-700 bg-blue-50 text-blue-800",
    off: "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  },
};

export function Chips<T extends string>({
  value,
  options,
  onChange,
  label,
  look = "filter",
}: {
  value: T;
  options: { key: T; label: string; count?: number }[];
  onChange: (v: T) => void;
  label: string;
  look?: ChipsLook;
}) {
  const l = LOOKS[look];
  return (
    <div role="group" aria-label={label} className={l.group}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`${l.button} ${value === o.key ? l.on : l.off}`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs font-normal">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative w-full lg:max-w-sm">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
      <Input id={id} className="h-10 bg-white pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Pager({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (page: number) => void }) {
  if (pageCount <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="text-sm text-slate-600">
        Page {page} of {pageCount}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

// Save and Cancel of a long form, always in reach. Lines up with the form above it.
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-30 border-t bg-white py-2 md:bottom-0 md:left-60">
      <div className="admin-width px-3 md:px-8">{children}</div>
    </div>
  );
}

export function EmptyState({ title, text, inside }: { title: string; text?: string; inside?: boolean }) {
  return (
    <div className={`bg-white px-4 py-10 text-center ${inside ? "" : "rounded-lg border"}`}>
      <p className="font-medium text-slate-700">{title}</p>
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Waiting>
      <div className="divide-y overflow-hidden rounded-lg border bg-white" aria-busy="true" aria-label="Loading">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="grid gap-2 px-4 py-4">
            <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </Waiting>
  );
}

// One white area with a line between its rows.
export function RowList({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <ul className={`divide-y overflow-hidden rounded-lg border bg-white ${className}`}>{children}</ul>;
}

// A row that opens something. The whole row can be tapped. "alert" tints it; the words and tags inside say what is wrong.
export function RowCard({ href, children, tone }: { href: string; children: React.ReactNode; tone?: "alert" }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 ${tone === "alert" ? "bg-blue-50 hover:bg-blue-100" : "hover:bg-slate-50"}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
    </Link>
  );
}

const TAG = {
  blue: "bg-blue-100 text-blue-800",
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-800",
  grey: "bg-slate-100 text-slate-700",
};

export function Tag({ tone = "grey", children }: { tone?: keyof typeof TAG; children: React.ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium leading-4 ${TAG[tone]}`}>
      {children}
    </span>
  );
}
