"use client";
import React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, asTrimmed, useZodForm } from "@/components/custom/data/useZodForm";
import Field, { FieldError } from "@/components/custom/admin/Field";
import { ListSkeleton, PageTitle, Panel } from "@/components/custom/admin/ui";
import { CancelCutoffSchema, RankSettingsSchema } from "@/schema/settings";
import { StoreAlertSchema } from "@/schema/stores";
import type { AdminSettings } from "@/lib/domain/settings";

type Loaded = AdminSettings & { smsConfigured: boolean };

const CUTOFFS = [
  { value: "CONFIRMED", label: "Until we confirm the booking" },
  { value: "ARRIVING", label: "Until the technician is on the way" },
  { value: "WORKING", label: "Until the technician starts the work" },
];

const URL = "/api/admin/settings";
const useSection = () => useSave({ fail: "Could not save", onDone: (_, message) => toast.success(message) });

function SaveButton({ saving }: { saving: boolean }) {
  return (
    <Button type="submit" disabled={saving} className="justify-self-start">
      {saving ? "Saving..." : "Save"}
    </Button>
  );
}

function AlertForm({ data }: { data: Loaded }) {
  const form = useZodForm(StoreAlertSchema, { adminAlertPhone: data.store?.adminAlertPhone ?? "" });
  const { send, saving } = useSection();
  return (
    <form className="grid gap-2" onSubmit={form.handleSubmit((v) => send("PUT", URL, { section: "alert", ...v }))} noValidate>
      <Field id="alert-phone" label="Send me an SMS on every new booking" hint="Leave empty to turn these alerts off." error={form.error("adminAlertPhone")}>
        <Input
          type="tel"
          inputMode="numeric"
          className="h-11"
          placeholder="10 digit mobile number"
          {...form.bind("alert-phone", "adminAlertPhone", asTrimmed)}
        />
      </Field>
      <p className={`rounded-md px-2.5 py-1.5 text-xs ${data.smsConfigured ? "bg-slate-50 text-slate-700" : "bg-blue-50 text-blue-900"}`}>
        {data.smsConfigured ? "SMS is switched on." : "SMS is not set up on the server yet, so alerts are recorded in Messages but not sent."}
      </p>
      <SaveButton saving={saving} />
    </form>
  );
}

function CutoffForm({ data }: { data: Loaded }) {
  const form = useZodForm(CancelCutoffSchema, { cancelBlockedFrom: data.cancelBlockedFrom as "CONFIRMED" | "ARRIVING" | "WORKING" });
  const { send, saving } = useSection();
  return (
    <form className="grid gap-2" onSubmit={form.handleSubmit((v) => send("PUT", URL, { section: "cutoff", ...v }))} noValidate>
      <Field id="cutoff" label="Customers can cancel online" error={form.error("cancelBlockedFrom")}>
        <select {...form.bind("cutoff", "cancelBlockedFrom")} className="h-11 rounded-md border bg-background px-3 text-sm">
          {CUTOFFS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <SaveButton saving={saving} />
    </form>
  );
}

function RanksForm({ data }: { data: Loaded }) {
  const { silver, gold, diamond } = data.ranks;
  const form = useZodForm(RankSettingsSchema, { silver, gold, diamond });
  const { send, saving } = useSection();
  // A rule about all three ranks together, so it is shown under them.
  const order = (form.errors as { order?: { message?: string } }).order?.message;
  return (
    <form className="grid gap-3" onSubmit={form.handleSubmit((v) => send("PUT", URL, { section: "ranks", ...v }))} noValidate>
      <p className="text-xs text-slate-600">
        A technician needs both the completed jobs and the average rating. Everyone starts at Bronze. Saving updates all technicians straight away.
      </p>
      {(["silver", "gold", "diamond"] as const).map((tier) => (
        <div key={tier} className="grid grid-cols-2 gap-2">
          <Field id={`${tier}-jobs`} label={`${tier[0].toUpperCase()}${tier.slice(1)}: completed jobs`} error={form.error(`${tier}.minJobs`)}>
            <Input type="number" inputMode="decimal" min={1} className="h-11" {...form.bind(`${tier}-jobs`, `${tier}.minJobs`, asNumber)} />
          </Field>
          <Field id={`${tier}-rating`} label="Average rating" error={form.error(`${tier}.minRating`)}>
            <Input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={1}
              max={5}
              className="h-11"
              {...form.bind(`${tier}-rating`, `${tier}.minRating`, asNumber)}
            />
          </Field>
        </div>
      ))}
      <FieldError>{order}</FieldError>
      <SaveButton saving={saving} />
    </form>
  );
}

export default function SettingsPage() {
  const { data } = useApi<Loaded>(URL, { fail: "Could not load settings", fresh: true });
  if (!data) return <ListSkeleton rows={4} />;
  const canEdit = data.canEditGlobal;
  const cutoffLabel = CUTOFFS.find((c) => c.value === data.cancelBlockedFrom)?.label ?? "";

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <div className="-mb-4 xl:col-span-2">
        <PageTitle
          title="Settings"
          sub={
            canEdit
              ? "Rules for the whole business. Each section saves on its own."
              : "Your store's alert number. The business-wide rules are set by the owner."
          }
        />
      </div>

      <Panel title={`New booking alert${data.store ? ` · ${data.store.name}` : ""}`}>
        <AlertForm data={data} />
      </Panel>

      {canEdit ? (
        <>
          <Panel title="Commission and stores">
            <p className="text-sm text-slate-600">
              What technicians pay, your share and the flat amount are set per store on the{" "}
              <Link href="/admin/stores" className="text-blue-700 underline">
                Stores
              </Link>{" "}
              screen.
            </p>
          </Panel>

          <Panel title="Customer cancellation">
            <CutoffForm data={data} />
          </Panel>

          <Panel title="Technician ranks">
            <RanksForm data={data} />
          </Panel>
        </>
      ) : (
        <Panel title="Rules set by the owner">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-slate-600">Customers can cancel</dt>
            <dd>{cutoffLabel}</dd>
            <dt className="text-slate-600">Silver</dt>
            <dd>
              {data.ranks.silver.minJobs} jobs and {data.ranks.silver.minRating} rating
            </dd>
            <dt className="text-slate-600">Gold</dt>
            <dd>
              {data.ranks.gold.minJobs} jobs and {data.ranks.gold.minRating} rating
            </dd>
            <dt className="text-slate-600">Diamond</dt>
            <dd>
              {data.ranks.diamond.minJobs} jobs and {data.ranks.diamond.minRating} rating
            </dd>
          </dl>
          <p className="mt-2 text-xs text-slate-600">Your store&apos;s commission terms are on the My store screen.</p>
        </Panel>
      )}
    </div>
  );
}
