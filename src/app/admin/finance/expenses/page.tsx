"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, asOptional, useZodForm } from "@/components/custom/data/useZodForm";
import Field from "@/components/custom/admin/Field";
import RangeSelector, { rangeQuery, type RangeValue } from "@/components/custom/admin/RangeSelector";
import { EmptyState, ListSkeleton, PageTitle, Pager, Panel, RowList } from "@/components/custom/admin/ui";
import { istDateString } from "@/lib/time";
import { rupees } from "@/lib/money";
import { ExpenseInputSchema } from "@/schema/finance";
import type { ExpenseList } from "@/lib/domain/finance";

const CATEGORY_HINTS = ["Google Ads", "Meta Ads", "Spare parts", "Fuel", "Tools", "Salary", "Rent", "Other"];

const labelClass = "text-xs font-medium";

function ExpenseForm() {
  const form = useZodForm(ExpenseInputSchema, { type: "EXPENSE", category: "", amount: undefined, date: istDateString(), bookingRef: "", note: "" });
  const save = useSave({
    fail: "Could not save",
    onDone: () => {
      toast.success("Saved");
      form.clear("amount", "note", "bookingRef");
    },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("POST", "/api/admin/finance/expenses", v))} className="grid gap-2 sm:grid-cols-2" noValidate>
      <Field id="type" label="Kind" labelClass={labelClass}>
        <select {...form.bind("type", "type")} className="h-11 rounded-md border bg-background px-3 text-sm">
          <option value="EXPENSE">Expense</option>
          <option value="AD_SPEND">Ad spend</option>
        </select>
      </Field>
      <Field id="category" label="Category" labelClass={labelClass} error={form.error("category")}>
        <Input list="category-hints" className="h-11" maxLength={60} {...form.bind("category", "category")} />
        <datalist id="category-hints">
          {CATEGORY_HINTS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field id="exp-amount" label="Amount (₹)" labelClass={labelClass} error={form.error("amount")}>
        <Input type="number" inputMode="decimal" step="0.01" min={0} className="h-11" {...form.bind("exp-amount", "amount", asNumber)} />
      </Field>
      <Field id="exp-date" label="Date" labelClass={labelClass} error={form.error("date")}>
        <Input type="date" className="h-11" {...form.bind("exp-date", "date")} />
      </Field>
      <Field id="exp-ref" label="Booking reference (optional)" labelClass={labelClass} error={form.error("bookingRef")}>
        <Input className="h-11" maxLength={20} {...form.bind("exp-ref", "bookingRef", asOptional)} />
      </Field>
      <Field id="exp-note" label="Note (optional)" labelClass={labelClass} error={form.error("note")}>
        <Input className="h-11" maxLength={200} {...form.bind("exp-note", "note", asOptional)} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={save.saving}>
          {save.saving ? "Saving..." : "Add"}
        </Button>
      </div>
    </form>
  );
}

export default function ExpensesPage() {
  const today = istDateString();
  const [range, setRange] = useState<RangeValue>({ preset: "this_month", from: today, to: today });
  const [page, setPage] = useState(1);
  const { data: list } = useApi<ExpenseList>(`/api/admin/finance/expenses?${rangeQuery(range)}&page=${page}`, {
    fail: "Could not load",
    // Only while turning pages. Another period must not show the totals of the last one.
    keepPrevious: (oldUrl) => oldUrl.includes(`?${rangeQuery(range)}&`),
  });

  const changeRange = (v: RangeValue) => {
    setPage(1);
    setRange(v);
  };

  const remover = useSave({ fail: "Could not delete", onDone: () => toast.success("Deleted") });
  const remove = (id: string) => {
    if (window.confirm("Delete this entry?")) remover.send("DELETE", `/api/admin/finance/expenses/${id}`);
  };

  return (
    <div>
      <PageTitle title="Expenses and ad spend" back={{ href: "/admin/finance", label: "Money" }} />

      <Panel title="Add an entry" className="mb-4">
        <ExpenseForm />
      </Panel>

      <div className="mb-2">
        <RangeSelector value={range} onChange={changeRange} />
      </div>

      {list && (
        <p className="mb-2 text-sm text-muted-foreground">
          Expenses <strong className="text-foreground">{rupees(list.totals.expense)}</strong> · Ad spend{" "}
          <strong className="text-foreground">{rupees(list.totals.adSpend)}</strong>
        </p>
      )}

      {!list ? (
        <ListSkeleton rows={3} />
      ) : list.items.length === 0 ? (
        <EmptyState title="Nothing recorded in this period" />
      ) : (
        <RowList>
          {list.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  {i.category}{" "}
                  <span
                    className={`ml-1 rounded px-1.5 py-0.5 text-xs font-medium ${i.type === "AD_SPEND" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"}`}
                  >
                    {i.type === "AD_SPEND" ? "Ad spend" : "Expense"}
                  </span>
                </p>
                <p className="text-sm text-slate-600">
                  {friendlyDay(i.date)}
                  {i.bookingId && (
                    <>
                      {" · "}
                      <Link href={`/admin/bookings/${i.bookingId}`} className="text-blue-700 underline">
                        {i.bookingRef}
                      </Link>
                    </>
                  )}
                  {i.note ? ` · ${i.note}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="text-sm font-semibold text-slate-900">{rupees(i.amount)}</span>
                <button
                  onClick={() => remove(i.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
                  aria-label={`Delete ${i.category} on ${i.date}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </RowList>
      )}

      {list && <Pager page={page} pageCount={list.pageCount} onPage={setPage} />}
    </div>
  );
}
