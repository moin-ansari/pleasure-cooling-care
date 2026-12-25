"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ChevronRight, MapPin, Plus, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, asTrimmed, useZodForm } from "@/components/custom/data/useZodForm";
import Field from "@/components/custom/admin/Field";
import { EmptyState, ListSkeleton, PageTitle, Tag } from "@/components/custom/admin/ui";
import { rupees } from "@/lib/money";
import { CoAdminCreateSchema, CoAdminUpdateSchema, StoreInputSchema, StoreUpdateSchema } from "@/schema/stores";
import type { StoreItem } from "@/lib/domain/stores";

type Admin = StoreItem["admins"][number];
type StoreValues = {
  name: string;
  technicianRatePercent: number;
  ownerRatePercent: number;
  flatAmount: number;
  adminAlertPhone?: string;
  isActive?: boolean;
};
type CoAdminValues = { name: string; email?: string; phone?: string; password?: string; newPassword?: string; isActive?: boolean; storeId: string };

const terms = (s: StoreItem) => {
  const flat = s.flatAmount > 0 ? ` + ${rupees(s.flatAmount)}` : "";
  return s.isMain
    ? `Technicians pay ${s.technicianRatePercent}%${flat}. All of it is yours.`
    : `Technicians pay ${s.technicianRatePercent}%${flat}. You get ${s.ownerRatePercent}%${flat}, the store keeps ${(s.technicianRatePercent - s.ownerRatePercent).toFixed(2).replace(/\.?0+$/, "")}%.`;
};

function StoreForm({ store, onDone }: { store?: StoreItem; onDone: () => void }) {
  const isMain = store?.isMain ?? false;
  const technicianRatePercent = store?.technicianRatePercent ?? 20;
  const form = useZodForm<StoreValues, StoreValues>(store ? StoreUpdateSchema : StoreInputSchema, {
    name: store?.name ?? "",
    technicianRatePercent,
    // In the owner's own store everything the technicians pay is the owner's, so the two always match.
    ownerRatePercent: isMain ? technicianRatePercent : (store?.ownerRatePercent ?? 10),
    flatAmount: store?.flatAmount ?? 0,
    adminAlertPhone: store?.adminAlertPhone ?? "",
    ...(store ? { isActive: store.isActive } : {}),
  });
  const save = useSave({
    fail: "Could not save",
    onDone: (_, message) => {
      toast.success(message);
      onDone();
    },
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => (store ? save.send("PUT", `/api/admin/stores/${store.id}`, v) : save.send("POST", "/api/admin/stores", v)))}
      className="mt-3 grid gap-3"
      noValidate
    >
      <Field id="s-name" label="Store name" error={form.error("name")}>
        <Input className="h-11" maxLength={60} {...form.bind("s-name", "name")} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field id="s-rate" label="Technician pays (%)" hint="Of the service charge" error={form.error("technicianRatePercent")}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            min={0}
            max={100}
            className="h-11"
            {...form.bind("s-rate", "technicianRatePercent", {
              ...asNumber,
              onChange: () => isMain && form.setValue("ownerRatePercent", form.getValues("technicianRatePercent")),
            })}
          />
        </Field>
        {!isMain && (
          <Field id="s-owner" label="Your share (%)" hint="Out of that percentage" error={form.error("ownerRatePercent")}>
            <Input type="number" inputMode="decimal" step="0.01" min={0} max={100} className="h-11" {...form.bind("s-owner", "ownerRatePercent", asNumber)} />
          </Field>
        )}
      </div>
      <Field
        id="s-flat"
        label="Flat amount per job (₹)"
        hint="Charged on top, and always yours. Use it for ads, store costs or salaries. 0 for none."
        error={form.error("flatAmount")}
      >
        <Input
          type="number"
          inputMode="decimal"
          step="0.01"
          min={0}
          className="h-11"
          {...form.bind("s-flat", "flatAmount", { setValueAs: (v) => Number(v || 0) })}
        />
      </Field>
      <Field
        id="s-phone"
        label="New booking alert number"
        hint="Gets an SMS for every new booking in this store. Leave empty for none."
        error={form.error("adminAlertPhone")}
      >
        <Input type="tel" inputMode="numeric" className="h-11" placeholder="10 digit mobile number" {...form.bind("s-phone", "adminAlertPhone", asTrimmed)} />
      </Field>
      {store && !isMain && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" {...form.register("isActive")} />
          Store is active (move its cities to another store before switching it off)
        </label>
      )}
      <p className="text-xs text-slate-600">New rates apply to jobs completed from now on. Finished jobs keep the terms they were done under.</p>
      <Button type="submit" className="h-11" disabled={save.saving}>
        {save.saving ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}

function CoAdminForm({ storeId, admin, onDone }: { storeId: string; admin?: Admin; onDone: () => void }) {
  const passwordField = admin ? "newPassword" : "password";
  const form = useZodForm<CoAdminValues, CoAdminValues>(admin ? CoAdminUpdateSchema : CoAdminCreateSchema, {
    name: admin?.name ?? "",
    email: admin?.email ?? "",
    phone: admin?.phone ?? "",
    isActive: admin?.isActive ?? true,
    storeId,
    [passwordField]: "",
  });
  const save = useSave({
    fail: "Could not save",
    onDone: (_, message) => {
      toast.success(message);
      onDone();
    },
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => (admin ? save.send("PUT", `/api/admin/co-admins/${admin.id}`, v) : save.send("POST", "/api/admin/co-admins", v)))}
      className="mt-3 grid gap-3"
      noValidate
    >
      <Field id="a-name" label="Name" error={form.error("name")}>
        <Input className="h-11" maxLength={80} {...form.bind("a-name", "name")} />
      </Field>
      <Field id="a-email" label="Email (the login)" error={form.error("email")}>
        <Input type="email" className="h-11" disabled={!!admin} {...form.bind("a-email", "email")} />
      </Field>
      <Field id="a-phone" label="Mobile number (optional)" error={form.error("phone")}>
        <Input type="tel" inputMode="numeric" className="h-11" {...form.bind("a-phone", "phone", asTrimmed)} />
      </Field>
      <Field
        id="a-pass"
        label={admin ? "New password (leave empty to keep the current one)" : "Password"}
        hint="At least 8 characters. Tell them in person, not by SMS."
        error={form.error(passwordField)}
      >
        <Input type="text" autoComplete="off" className="h-11" {...form.bind("a-pass", passwordField)} />
      </Field>
      {admin && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" {...form.register("isActive")} />
          Account is active (switching it off signs them out straight away)
        </label>
      )}
      <Button type="submit" className="h-11" disabled={save.saving}>
        {save.saving ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}

export default function StoresPage() {
  const { me } = useAdmin();
  const isOwner = me?.isOwner ?? false;
  const { data: stores } = useApi<StoreItem[]>("/api/admin/stores", { fail: "Could not load stores" });

  // What each sheet shows is kept after it closes, so nothing jumps while it slides away.
  const [storeSheet, setStoreSheet] = useState<{ open: boolean; store?: StoreItem }>({ open: false });
  const [adminSheet, setAdminSheet] = useState<{ open: boolean; store?: StoreItem; admin?: Admin }>({ open: false });
  const closeStore = () => setStoreSheet((s) => ({ ...s, open: false }));
  const closeAdmin = () => setAdminSheet((s) => ({ ...s, open: false }));

  return (
    <div className="pb-6">
      <PageTitle
        title={isOwner ? "Stores" : "My store"}
        sub={isOwner ? "A store is a group of cities run by you or by a co-admin. Money terms and balances are per store." : undefined}
        action={
          isOwner && (
            <Button size="sm" onClick={() => setStoreSheet({ open: true })}>
              <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Add
            </Button>
          )
        }
      />

      {!stores ? (
        <ListSkeleton />
      ) : stores.length === 0 ? (
        <EmptyState title="No stores" />
      ) : (
        <ul className="grid items-start gap-4 2xl:grid-cols-2">
          {stores.map((s) => (
            <li key={s.id} className={`rounded-lg border bg-white p-4 ${s.isActive ? "" : "bg-slate-50"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                    {s.name}
                    {s.isMain && <Tag tone="blue">Yours</Tag>}
                    {!s.isActive && <Tag>Off</Tag>}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">{terms(s)}</p>
                </div>
                {isOwner && (
                  <Button size="sm" variant="outline" onClick={() => setStoreSheet({ open: true, store: s })}>
                    Edit
                  </Button>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Cities">
                {s.cities.length === 0 ? (
                  <span className="text-xs text-slate-600">No cities yet</span>
                ) : (
                  s.cities.map((c) => (
                    <span
                      key={c.id}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${c.isActive ? "bg-blue-50 text-blue-800" : "bg-slate-100 text-slate-600"}`}
                    >
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {c.district}
                    </span>
                  ))
                )}
              </div>

              <div className="mt-2 flex items-center gap-3 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" /> {s.technicianCount} {s.technicianCount === 1 ? "technician" : "technicians"}
                </span>
                {s.adminAlertPhone && <span>Alerts to {s.adminAlertPhone}</span>}
              </div>

              {!s.isMain && (
                <Link href={`/admin/stores/${s.id}`} className="mt-3 flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-slate-50">
                  <span>
                    {isOwner ? "Owes you" : "Your store owes the owner"}
                    <strong className="ml-2">{rupees(s.owesOwner)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-xs font-medium text-blue-700">
                    {isOwner ? "Record payment" : "See details"} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              )}

              {!s.isMain && (
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-900">Co-admins</p>
                    {isOwner && (
                      <button
                        className="tap inline-flex items-center gap-1 text-sm font-medium text-blue-700"
                        onClick={() => setAdminSheet({ open: true, store: s })}
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Add
                      </button>
                    )}
                  </div>
                  {s.admins.length === 0 ? (
                    <p className="text-xs text-slate-600">No co-admin yet.</p>
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {s.admins.map((ad) => (
                        <li key={ad.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{ad.name || ad.email}</span>
                            <span className="block truncate text-xs text-slate-600">
                              {ad.email}
                              {ad.phone ? ` · ${ad.phone}` : ""}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {!ad.isActive && <Tag>Off</Tag>}
                            {isOwner && (
                              <Button size="sm" variant="outline" onClick={() => setAdminSheet({ open: true, store: s, admin: ad })}>
                                Edit
                              </Button>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <p className="mt-3 text-xs text-slate-600">
          To move a city to another store, or add a new city, use{" "}
          <Link href="/admin/service-areas" className="text-blue-700 underline">
            Cities
          </Link>
          .
        </p>
      )}

      <Sheet open={storeSheet.open} onOpenChange={(o) => !o && closeStore()}>
        <SheetContent side="bottom" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{storeSheet.store ? `Edit ${storeSheet.store.name}` : "Add a store"}</SheetTitle>
            <SheetDescription>
              {storeSheet.store?.isMain
                ? "Your own store. Everything the technicians pay comes to you."
                : "What technicians pay, and how it is shared between you and the store."}
            </SheetDescription>
          </SheetHeader>
          <StoreForm store={storeSheet.store} onDone={closeStore} />
        </SheetContent>
      </Sheet>

      <Sheet open={adminSheet.open} onOpenChange={(o) => !o && closeAdmin()}>
        <SheetContent side="bottom" className="mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{adminSheet.admin ? "Edit co-admin" : "Add a co-admin"}</SheetTitle>
            <SheetDescription>{adminSheet.store?.name}. They see and manage only this store.</SheetDescription>
          </SheetHeader>
          {adminSheet.store && <CoAdminForm storeId={adminSheet.store.id} admin={adminSheet.admin} onDone={closeAdmin} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}
