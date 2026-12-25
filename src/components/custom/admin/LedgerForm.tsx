"use client";
import React from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Field from "@/components/custom/admin/Field";
import { useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import { LedgerFormSchema } from "@/schema/finance";

const labelClass = "text-xs font-medium";
const selectClass = "h-11 rounded-md border bg-background px-3 text-sm";

// Records a payment or a correction, for a technician or for a store.
export default function LedgerForm({
  url,
  kinds,
  effects,
  onRecorded,
}: {
  url: string;
  kinds: { value: string; label: string }[];
  effects: { add: string; subtract: string };
  onRecorded: () => void;
}) {
  const form = useZodForm(LedgerFormSchema, { kind: kinds[0].value, amount: undefined, direction: "add", note: "" });
  const adjusting = form.watch("kind") === "ADJUSTMENT";
  const save = useSave({
    fail: "Could not record",
    onDone: () => {
      toast.success("Recorded");
      form.clear("amount", "note");
      onRecorded();
    },
  });

  return (
    <form onSubmit={form.handleSubmit((v) => save.send("POST", url, v))} className="grid gap-2 sm:grid-cols-2" noValidate>
      <Field id="kind" label="What happened" labelClass={labelClass}>
        <select {...form.bind("kind", "kind")} className={selectClass}>
          {kinds.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="amount" label="Amount (₹)" labelClass={labelClass} error={form.error("amount")}>
        <Input type="number" inputMode="decimal" step="0.01" min={0} className="h-11" {...form.bind("amount", "amount", asNumber)} />
      </Field>
      {adjusting && (
        <Field id="direction" label="Effect" labelClass={labelClass}>
          <select {...form.bind("direction", "direction")} className={selectClass}>
            <option value="add">{effects.add}</option>
            <option value="subtract">{effects.subtract}</option>
          </select>
        </Field>
      )}
      <Field
        id="note"
        label={`Note ${adjusting ? "(required)" : "(optional)"}`}
        labelClass={labelClass}
        className={`gap-1 ${adjusting ? "" : "sm:col-span-2"}`}
        error={form.error("note")}
      >
        <Input className="h-11" maxLength={200} {...form.bind("note", "note")} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={save.saving}>
          {save.saving ? "Saving..." : "Record"}
        </Button>
      </div>
    </form>
  );
}
