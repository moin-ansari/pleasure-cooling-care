"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { CheckSquare, Pencil, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import Field from "@/components/custom/admin/Field";
import { ActionBar, Chips, EmptyState, ListSkeleton, PageTitle, RowList, SearchBox } from "@/components/custom/admin/ui";
import { APPLIANCE_CATEGORIES, CATEGORY_LABELS, type ApplianceCategoryValue } from "@/constants/appliances";
import { PriceChangeSchema, QuickEditSchema, bulkPrice } from "@/schema/service";
import type { AdminServiceItem } from "@/lib/domain/services";
import { rupees } from "@/lib/money";

type Category = ApplianceCategoryValue | "ALL";
type Status = "all" | "shown" | "hidden";
type PriceMode = "setPrice" | "changePercent" | "changeAmount";

const PRICE_MODES: { key: PriceMode; label: string; hint: string }[] = [
  { key: "changePercent", label: "Change by %", hint: "10 raises prices by 10%. -10 lowers them by 10%." },
  { key: "changeAmount", label: "Add or subtract ₹", hint: "50 adds ₹50 to each. -50 takes ₹50 off." },
  { key: "setPrice", label: "Set one price", hint: "Every selected service gets this price." },
];

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-blue-700" : "bg-slate-300"}`}
    >
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function QuickEditForm({ service, onSaved }: { service: AdminServiceItem; onSaved: (s: AdminServiceItem) => void }) {
  const form = useZodForm(QuickEditSchema, { price: service.price, warrantyDurationDays: service.warrantyDurationDays });
  const save = useSave<AdminServiceItem>({
    fail: "Could not save",
    onDone: (s) => {
      toast.success("Saved");
      onSaved(s);
    },
  });
  return (
    <form onSubmit={form.handleSubmit((v) => save.send("PATCH", `/api/services/${service.id}`, v))} className="mt-3 grid gap-3" noValidate>
      <Field id="q-price" label="Price (₹)" labelClass="text-xs font-medium" error={form.error("price")}>
        <Input type="number" inputMode="numeric" min={0} className="h-11" onFocus={(e) => e.target.select()} {...form.bind("q-price", "price", asNumber)} />
      </Field>
      <Field id="q-days" label="Guarantee (days, 0 for none)" labelClass="text-xs font-medium" error={form.error("warrantyDurationDays")}>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          className="h-11"
          onFocus={(e) => e.target.select()}
          {...form.bind("q-days", "warrantyDurationDays", asNumber)}
        />
      </Field>
      <Button type="submit" disabled={save.saving} className="h-11">
        {save.saving ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}

function PriceChangeSheet({ chosen, onDone }: { chosen: AdminServiceItem[]; onDone: () => void }) {
  const form = useZodForm(PriceChangeSchema, { action: "changePercent", ids: chosen.map((s) => s.id), value: undefined });
  const save = useSave({
    fail: "Could not update",
    onDone: (_, message) => {
      toast.success(message);
      onDone();
    },
  });
  const mode = form.watch("action");
  const ready = PriceChangeSchema.safeParse(form.watch());
  const preview = ready.success ? chosen.slice(0, 3).map((s) => ({ s, next: bulkPrice(s.price, mode, ready.data.value) })) : [];
  return (
    <>
      <SheetHeader>
        <SheetTitle>
          Change price of {chosen.length} {chosen.length === 1 ? "service" : "services"}
        </SheetTitle>
        <SheetDescription>{PRICE_MODES.find((m) => m.key === mode)?.hint}</SheetDescription>
      </SheetHeader>
      <form onSubmit={form.handleSubmit((v) => save.send("POST", "/api/services/bulk", v))} className="mt-3 grid gap-3" noValidate>
        <Chips<PriceMode>
          label="How"
          value={mode}
          onChange={(m) => {
            form.setValue("action", m);
            form.clear("value");
          }}
          options={PRICE_MODES.map((m) => ({ key: m.key, label: m.label }))}
        />
        <Field id="b-value" label={mode === "changePercent" ? "Percent" : "Rupees"} labelClass="text-xs font-medium" error={form.error("value")}>
          <Input type="number" inputMode="numeric" className="h-11" {...form.bind("b-value", "value", asNumber)} />
        </Field>
        {preview.length > 0 && (
          <ul className="rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
            {preview.map(({ s, next }) => (
              <li key={s.id} className="flex justify-between gap-2">
                <span className="truncate">
                  {s.serviceType} ({s.applianceSubType})
                </span>
                <span className="shrink-0">
                  {rupees(s.price)} → <strong>{rupees(next)}</strong>
                </span>
              </li>
            ))}
            {chosen.length > preview.length && <li className="text-slate-600">and {chosen.length - preview.length} more</li>}
          </ul>
        )}
        <Button type="submit" className="h-11" disabled={save.saving || form.watch("value") === undefined}>
          {save.saving ? "Saving..." : "Apply"}
        </Button>
      </form>
    </>
  );
}

export default function ServicesPage() {
  const { me } = useAdmin();
  // Only the owner can change services and prices. Co-admins can look.
  const canEdit = me?.isOwner ?? false;
  const { data: services, put } = useApi<AdminServiceItem[]>("/api/services?all=true", { fail: "Could not load services" });
  const [category, setCategory] = useState<Category>("ALL");
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<{ open: boolean; service?: AdminServiceItem }>({ open: false });
  const [priceOpen, setPriceOpen] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (services ?? []).filter(
      (s) =>
        (category === "ALL" || s.applianceCategory === category) &&
        (status === "all" || (status === "shown" ? s.isActive : !s.isActive)) &&
        (!q || `${s.serviceType} ${s.applianceSubType} ${CATEGORY_LABELS[s.applianceCategory]}`.toLowerCase().includes(q)),
    );
  }, [services, category, status, query]);

  const groups = useMemo(
    () => APPLIANCE_CATEGORIES.map((c) => ({ category: c, items: visible.filter((s) => s.applianceCategory === c) })).filter((g) => g.items.length > 0),
    [visible],
  );

  const urlOf = (s: AdminServiceItem) => `/api/services/${s.id}`;
  const visibility = useSave<{ id: string; isActive: boolean }>({
    fail: "Could not save",
    onDone: ({ id, isActive }) => {
      put((list) => list.map((x) => (x.id === id ? { ...x, isActive } : x)));
      toast.success(isActive ? "Now shown to customers" : "Hidden from customers");
    },
  });

  const toggleSelect = (id: string) =>
    setSelected((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const bulk = useSave({
    fail: "Could not update",
    onDone: (_, message) => {
      toast.success(message);
      stopSelecting();
    },
  });
  const bulkVisibility = (action: "show" | "hide") => bulk.send("POST", "/api/services/bulk", { ids: Array.from(selected), action });

  const chosen = (services ?? []).filter((s) => selected.has(s.id));
  return (
    <div className={selecting ? "pb-36" : "pb-6"}>
      <PageTitle
        title="Services"
        sub={services ? `${services.length} services · ${services.filter((s) => s.isActive).length} shown to customers` : undefined}
        action={
          canEdit && (
            <div className="flex gap-2">
              <Button size="sm" variant={selecting ? "default" : "outline"} onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>
                {selecting ? "Done" : "Select"}
              </Button>
              <Button asChild size="sm">
                <Link href="/admin/services/new">
                  <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Add
                </Link>
              </Button>
            </div>
          )
        }
      />

      <div className="mb-3">
        <Chips<Status>
          look="tabs"
          label="Visibility"
          value={status}
          onChange={setStatus}
          options={[
            { key: "all", label: "Any status" },
            { key: "shown", label: "Shown", count: services?.filter((s) => s.isActive).length },
            { key: "hidden", label: "Hidden", count: services?.filter((s) => !s.isActive).length },
          ]}
        />
      </div>
      <div className="mb-4 grid gap-2 lg:flex lg:items-center lg:justify-between">
        <SearchBox id="service-search" label="Search services" placeholder="Search services" value={query} onChange={setQuery} />
        <Chips<Category>
          label="Appliance"
          value={category}
          onChange={setCategory}
          options={[{ key: "ALL", label: "All" }, ...APPLIANCE_CATEGORIES.map((c) => ({ key: c as Category, label: CATEGORY_LABELS[c] }))]}
        />
      </div>

      {!services ? (
        <ListSkeleton />
      ) : groups.length === 0 ? (
        <EmptyState
          title={query || category !== "ALL" || status !== "all" ? "No services match" : "No services yet"}
          text={services.length === 0 ? "Add your first service to show it on the website." : undefined}
        />
      ) : (
        <div className="grid gap-4">
          {groups.map((g) => (
            <section key={g.category} aria-labelledby={`h-${g.category}`}>
              <h2 id={`h-${g.category}`} className="mb-2 text-base font-semibold text-slate-900">
                {CATEGORY_LABELS[g.category]} <span className="ml-1 text-xs font-normal text-slate-600">{g.items.length}</span>
              </h2>
              <RowList>
                {g.items.map((s) => (
                  <li key={s.id} className={`px-4 py-3 lg:flex lg:items-center lg:gap-6 lg:py-2 ${selected.has(s.id) ? "bg-blue-50" : ""}`}>
                    <div className="flex items-start gap-3 lg:flex-1 lg:items-center">
                      {selecting && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(s.id)}
                          aria-label={`${selected.has(s.id) ? "Deselect" : "Select"} ${s.serviceType} ${s.applianceSubType}`}
                          aria-pressed={selected.has(s.id)}
                          className="tap shrink-0 text-blue-700"
                        >
                          {selected.has(s.id) ? (
                            <CheckSquare className="h-6 w-6" aria-hidden="true" />
                          ) : (
                            <Square className="h-6 w-6 text-slate-400" aria-hidden="true" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${s.isActive ? "text-slate-900" : "text-slate-600"}`}>{s.serviceType}</p>
                        <p className="text-sm text-slate-600">{s.applianceSubType}</p>
                      </div>
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => setEditing({ open: true, service: s })}
                          className="min-h-[36px] shrink-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 hover:border-blue-700 hover:text-blue-700 lg:min-w-[5.5rem] lg:text-right"
                          aria-label={`Change price of ${s.serviceType} ${s.applianceSubType}, now ${rupees(s.price)}`}
                        >
                          {rupees(s.price)}
                        </button>
                      ) : (
                        <span className="shrink-0 px-1 text-sm font-semibold text-slate-900">{rupees(s.price)}</span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 lg:mt-0 lg:w-[24rem]">
                      <div className="min-w-0 text-sm text-slate-600 lg:grid lg:flex-1 lg:grid-cols-2">
                        <span className="max-lg:after:content-['_·_']">
                          {s.warrantyDurationDays ? `${s.warrantyDurationDays}-day guarantee` : "No guarantee"}
                        </span>
                        <span>
                          {s.bookingCount} {s.bookingCount === 1 ? "booking" : "bookings"}
                        </span>
                      </div>
                      {canEdit ? (
                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            href={`/admin/services/${s.id}`}
                            className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${s.serviceType} ${s.applianceSubType}`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Switch
                            on={s.isActive}
                            disabled={visibility.savingUrl === urlOf(s)}
                            label={`${s.isActive ? "Hide" : "Show"} ${s.serviceType} ${s.applianceSubType} on the website`}
                            onChange={(v) => visibility.send("PATCH", urlOf(s), { isActive: v })}
                          />
                        </div>
                      ) : (
                        <span
                          className={`rounded px-1.5 py-0.5 text-xs font-medium ${s.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}
                        >
                          {s.isActive ? "Shown" : "Hidden"}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </RowList>
            </section>
          ))}
        </div>
      )}

      {selecting && (
        <ActionBar>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-sm font-medium">{selected.size} selected</span>
            <Button size="sm" variant="outline" onClick={() => setSelected(new Set(visible.map((s) => s.id)))}>
              All {visible.length}
            </Button>
            <Button size="sm" variant="outline" disabled={selected.size === 0 || bulk.saving} onClick={() => bulkVisibility("show")}>
              Show
            </Button>
            <Button size="sm" variant="outline" disabled={selected.size === 0 || bulk.saving} onClick={() => bulkVisibility("hide")}>
              Hide
            </Button>
            <Button size="sm" disabled={selected.size === 0 || bulk.saving} onClick={() => setPriceOpen(true)}>
              Change price
            </Button>
          </div>
        </ActionBar>
      )}

      <Sheet open={editing.open} onOpenChange={(open) => setEditing((e) => ({ ...e, open }))}>
        <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{editing.service?.serviceType}</SheetTitle>
            <SheetDescription>
              {editing.service && `${CATEGORY_LABELS[editing.service.applianceCategory]}, ${editing.service.applianceSubType}`}
            </SheetDescription>
          </SheetHeader>
          {editing.service && (
            <QuickEditForm
              service={editing.service}
              onSaved={({ id, price, warrantyDurationDays }) => {
                put((list) => list.map((x) => (x.id === id ? { ...x, price, warrantyDurationDays } : x)));
                setEditing((e) => ({ ...e, open: false }));
              }}
            />
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={priceOpen} onOpenChange={setPriceOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
          <PriceChangeSheet
            chosen={chosen}
            onDone={() => {
              setPriceOpen(false);
              stopSelecting();
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
