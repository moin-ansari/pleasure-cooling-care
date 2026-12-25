"use client";
import React, { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import FormField from "@/components/custom/FormField";
import { Input } from "@/components/ui/input";
import { MAX_BOOKING_DAYS_AHEAD, TIME_SLOTS } from "@/constants/booking";
import { addDaysToDateString, formatIstDay, istDateString, istDateToUtc } from "@/lib/time";
import { isSlotOpen } from "@/lib/visitTime";
import { slotLabel } from "@/lib/words";

const DAYS_SHOWN = 5;

function Choice({ name, checked, onPick, children }: { name: string; checked: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <label
      className={`relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center text-[13px] font-semibold leading-tight text-slate-900 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${
        checked ? "border-blue-700 bg-blue-50 ring-2 ring-blue-200" : "border-input bg-white"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onPick} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      {children}
    </label>
  );
}

// The next few days and the open times as buttons. "Other date" brings up a calendar for any later day.
export default function VisitPicker({
  date,
  time,
  onDate,
  onTime,
  dateField,
  dateError,
  timeError,
}: {
  date: string;
  time: string;
  onDate: (date: string) => void;
  onTime: (time: string) => void;
  dateField: UseFormRegisterReturn;
  dateError?: string;
  timeError?: string;
}) {
  const [other, setOther] = useState(false);
  const today = istDateString();
  // Today is offered only while a visit can still be made.
  const first = TIME_SLOTS.some((t) => isSlotOpen(today, t)) ? 0 : 1;
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDaysToDateString(today, first + i));
  const slots = TIME_SLOTS.filter((t) => isSlotOpen(date, t));

  return (
    <div className="grid gap-2.5">
      <fieldset>
        <legend className="mb-2.5 text-base font-bold text-slate-900">When should we come?</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-1.5 sm:gap-2">
          {days.map((d) => {
            const [weekday, day] = formatIstDay(istDateToUtc(d)).split(", ");
            return (
              <Choice
                key={d}
                name="visit-day"
                checked={!other && date === d}
                onPick={() => {
                  setOther(false);
                  onDate(d);
                }}
              >
                {d === today ? "Today" : weekday} <span className="text-[11px] font-normal text-slate-600">{day}</span>
              </Choice>
            );
          })}
          <Choice
            name="visit-day"
            checked={other}
            onPick={() => {
              setOther(true);
              onDate("");
            }}
          >
            Other <span className="text-[11px] font-normal text-slate-600">date</span>
          </Choice>
        </div>
      </fieldset>

      {other ? (
        <FormField id="co-date" label="Date" error={dateError}>
          <Input className="h-11 sm:max-w-56" id="co-date" type="date" min={today} max={addDaysToDateString(today, MAX_BOOKING_DAYS_AHEAD)} {...dateField} />
        </FormField>
      ) : (
        dateError && (
          <p role="alert" className="text-xs text-red-600">
            {dateError}
          </p>
        )
      )}

      <fieldset>
        <legend className="sr-only">Time</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(3.9rem,1fr))] gap-1.5 max-[359px]:grid-cols-3 sm:gap-2">
          {slots.map((t) => (
            <Choice key={t} name="visit-time" checked={time === t} onPick={() => onTime(t)}>
              <span className="text-xs sm:text-[13px]">{slotLabel(t)}</span>
            </Choice>
          ))}
        </div>
        {(timeError || slots.length === 0) && (
          <p role="alert" className="text-xs text-red-600">
            {timeError ?? "No slots left today. Choose another day."}
          </p>
        )}
      </fieldset>
    </div>
  );
}
