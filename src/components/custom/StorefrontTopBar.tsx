"use client";
import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, MapPin, X } from "lucide-react";
import { TIME_SLOTS, MIN_LEAD_MINUTES } from "@/constants/booking";
import { istMinutesOfDay, slotToMinutes } from "@/lib/time";
import type { ServiceAreaItem } from "@/lib/domain/serviceAreas";

// Next bookable slot today, in the same "far enough ahead" rule the booking form itself uses.
function nextSlotToday(): string | null {
  const cutoff = istMinutesOfDay() + MIN_LEAD_MINUTES;
  return TIME_SLOTS.find((slot) => slotToMinutes(slot) >= cutoff) ?? null;
}

// Sits on top of the hero image — a bold "when" line over a lighter "where" line with a dropdown, the
// same two-line shape Urban Company's app uses at the very top of its home screen. Same content and
// behaviour in every combination; `compact` tightens the spacing/type scale for the aspect-locked hero,
// and `tone` switches between white-on-dark (a scrim/solid background behind it) and blue-on-light (sitting
// directly on a light photo, no scrim).
export default function StorefrontTopBar({ areas, compact = false, tone = "light" }: { areas: ServiceAreaItem[]; compact?: boolean; tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => setReady(true), []);

  // A tap anywhere else, or Esc, closes the window.
  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      opener.current?.focus();
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const districts = areas.map((a) => a.district);
  const locationLabel =
    districts.length === 0 ? "Coming soon" : districts.length <= 2 ? districts.join(" & ") : `${districts[0]} & ${districts.length - 1} more`;
  const slot = ready ? nextSlotToday() : null;
  const whenLabel = !ready ? "Same-day service" : slot ? `Next slot today: ${slot}` : "Book for tomorrow";
  const whenColor = tone === "dark" ? "text-blue-900" : "text-white";
  const whereColor = tone === "dark" ? "text-blue-800" : "text-blue-100";

  return (
    <div ref={box} className={`relative ${compact ? "" : "px-3 pt-3 sm:px-6"}`}>
      <p className={`font-bold ${whenColor} ${compact ? "text-[11px] sm:text-sm lg:text-base" : "text-sm"}`}>{whenLabel}</p>
      <button
        ref={opener}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        disabled={districts.length === 0}
        className={`tap mt-0.5 flex items-center gap-1 font-medium ${whereColor} disabled:opacity-70 ${compact ? "text-[11px] sm:text-xs lg:text-sm" : "text-xs"}`}
      >
        <MapPin className={compact ? "h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5 shrink-0"} aria-hidden="true" />
        {locationLabel}
        <ChevronDown className={compact ? "h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5 shrink-0"} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 top-full z-30 lg:right-auto lg:w-80 mt-2 rounded-xl border bg-white p-3 text-left shadow-lg"
          role="dialog"
          aria-label="Where we serve"
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Where we serve</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="tap rounded p-1 text-slate-500 hover:bg-slate-100">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {districts.length === 0 ? (
            <p className="text-sm text-muted-foreground">We&apos;re setting up service areas. Please check back soon.</p>
          ) : (
            <ul className="grid gap-1.5">
              {areas.map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-sm text-slate-700">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
                  {a.district}, {a.state}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
