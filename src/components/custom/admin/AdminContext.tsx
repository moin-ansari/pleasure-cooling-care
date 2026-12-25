"use client";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useApi } from "@/components/custom/data/useApi";

interface AdminMe {
  name: string;
  role: "OWNER" | "CO_ADMIN";
  isOwner: boolean;
  store: { id: string; name: string } | null;
  cities: { id: string; district: string; isActive: boolean }[];
}

const CITY_KEY = "pcc-admin-city";

interface AdminContextValue {
  me: AdminMe | null;
  // The city picked in the switcher, or null for everything this admin may see.
  cityId: string | null;
  // False until the remembered city has been read, so nothing is loaded for the wrong one first.
  cityReady: boolean;
  // Goes up each time another city is picked. The open screen starts over.
  cityChanges: number;
  setCityId: (id: string | null) => void;
}

const AdminContext = createContext<AdminContextValue>({ me: null, cityId: null, cityReady: true, cityChanges: 0, setCityId: () => undefined });

export const useAdmin = () => useContext(AdminContext);

function readStoredCity(): string | null {
  try {
    return window.localStorage.getItem(CITY_KEY);
  } catch {
    return null;
  }
}

export function storeCity(id: string | null) {
  try {
    if (id) window.localStorage.setItem(CITY_KEY, id);
    else window.localStorage.removeItem(CITY_KEY);
  } catch {
    // Private browsing: the choice lasts until the page is closed.
  }
}

// Who is signed in, and which city they are looking at.
export function AdminProvider({ children }: { children: React.ReactNode }) {
  const me = useApi<AdminMe>("/api/admin/me").data ?? null;
  const [city, setCity] = useState<{ id: string | null; ready: boolean; changes: number }>({ id: null, ready: false, changes: 0 });

  useEffect(() => setCity({ id: readStoredCity(), ready: true, changes: 0 }), []);

  // A remembered city that this admin cannot use (for example after a change of store) is dropped.
  useEffect(() => {
    if (!me || !city.id || me.cities.some((c) => c.id === city.id)) return;
    storeCity(null);
    setCity((old) => ({ ...old, id: null }));
  }, [me, city.id]);

  const setCityId = useCallback((id: string | null) => {
    storeCity(id);
    setCity((old) => ({ id, ready: true, changes: old.changes + 1 }));
  }, []);

  return <AdminContext.Provider value={{ me, cityId: city.id, cityReady: city.ready, cityChanges: city.changes, setCityId }}>{children}</AdminContext.Provider>;
}
