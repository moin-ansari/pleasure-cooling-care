"use client";
import React, { useEffect } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asOptional, useZodForm } from "@/components/custom/data/useZodForm";
import Field from "@/components/custom/admin/Field";
import { EmptyState, ListSkeleton, PageTitle, Panel, RowList } from "@/components/custom/admin/ui";
import { ServiceAreaInputSchema } from "@/schema/serviceArea";
import type { AdminAreaItem } from "@/lib/domain/serviceAreas";
import type { StoreItem } from "@/lib/domain/stores";

function AddCity({ stores }: { stores: StoreItem[] }) {
  const form = useZodForm(ServiceAreaInputSchema, { state: "Uttar Pradesh", district: "", isActive: true, storeId: "" });
  const save = useSave({
    fail: "Something went wrong",
    onDone: (_, message) => {
      toast.success(message);
      form.resetField("district");
    },
  });

  // Starts on the owner's own store, once the stores are known.
  const main = stores.find((s) => s.isMain)?.id;
  const { getValues, setValue } = form;
  useEffect(() => {
    if (main && !getValues("storeId")) setValue("storeId", main);
  }, [main, getValues, setValue]);

  return (
    <form onSubmit={form.handleSubmit((v) => save.send("POST", "/api/service-areas", v))} className="grid gap-2 sm:grid-cols-2" noValidate>
      <Field id="area-state" label="State" labelClass="text-xs font-medium" error={form.error("state")}>
        <Input className="h-11" {...form.bind("area-state", "state")} />
      </Field>
      <Field id="area-district" label="City or district" labelClass="text-xs font-medium" error={form.error("district")}>
        <Input className="h-11" placeholder="e.g. Budaun" {...form.bind("area-district", "district")} />
      </Field>
      <Field id="area-store" label="Store that serves it" labelClass="text-xs font-medium" className="gap-1 sm:col-span-2">
        <select {...form.bind("area-store", "storeId", asOptional)} className="h-11 rounded-md border bg-background px-3 text-sm">
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.isMain ? " (yours)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" className="h-11" disabled={save.saving || !form.watch("district").trim()}>
          Add city
        </Button>
      </div>
    </form>
  );
}

export default function ServiceAreasPage() {
  const { me } = useAdmin();
  const isOwner = me?.isOwner ?? false;
  const { data: areas } = useApi<AdminAreaItem[]>("/api/service-areas?all=true", { fail: "Could not load cities" });
  const { data: allStores = [] } = useApi<StoreItem[]>("/api/admin/stores");
  const stores = allStores.filter((s) => s.isActive);
  const { send, saving: busy } = useSave({ fail: "Something went wrong", onDone: (_, message) => toast.success(message) });

  return (
    <div>
      <PageTitle
        title="Cities we serve"
        sub="Customers can book from any town or village inside an open city. Each open city also gets its own page on the website, and belongs to one store."
      />

      {isOwner && (
        <Panel title="Add a city" className="mb-4">
          <AddCity stores={stores} />
        </Panel>
      )}

      {!areas ? (
        <ListSkeleton rows={2} />
      ) : areas.length === 0 ? (
        <EmptyState title="No cities yet" text="Add a city to start taking bookings." />
      ) : (
        <RowList>
          {areas.map((a) => (
            <li key={a.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{a.district}</p>
                  <p className="text-sm text-slate-600">{a.state}</p>
                </div>
                <span className={`rounded px-2 py-0.5 text-xs font-medium ${a.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>
                  {a.isActive ? "Open for bookings" : "Closed"}
                </span>
              </div>

              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="grid gap-1">
                  <label className="text-xs text-slate-600" htmlFor={`store-${a.id}`}>
                    Served by
                  </label>
                  {isOwner ? (
                    <select
                      id={`store-${a.id}`}
                      value={a.storeId}
                      disabled={busy}
                      onChange={(e) => {
                        if (window.confirm(`Move ${a.district} to this store? New bookings will belong to it. Bookings already made stay where they are.`))
                          send("PUT", `/api/admin/cities/${a.id}/store`, { storeId: e.target.value });
                        else e.target.value = a.storeId;
                      }}
                      className="h-10 rounded-md border bg-background px-3 text-sm"
                    >
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-sm font-medium">{a.storeName}</p>
                  )}
                </div>
                {isOwner && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => send("PUT", `/api/service-areas/${a.id}`, { state: a.state, district: a.district, isActive: !a.isActive })}
                    >
                      {a.isActive ? "Close" : "Open"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      disabled={busy}
                      onClick={() => window.confirm(`Delete ${a.district}?`) && send("DELETE", `/api/service-areas/${a.id}`)}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </RowList>
      )}
    </div>
  );
}
