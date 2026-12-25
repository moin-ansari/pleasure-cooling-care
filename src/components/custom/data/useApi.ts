"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { ApiError, callApi, errorText } from "@/components/custom/data/api";

interface LoadOptions {
  fail?: string;
  quiet?: number[];
  // Wait for the newest copy. For forms: one filled from an older copy would undo someone else's change when saved.
  fresh?: boolean;
  // Keep showing the last page while the next one loads.
  keepPrevious?: boolean | ((oldUrl: string) => boolean);
}

// Loads what a screen shows. Pass null to load nothing yet.
export function useApi<T>(url: string | null, { fail, quiet, fresh, keepPrevious }: LoadOptions = {}) {
  const client = useQueryClient();
  const { cityId, cityReady } = useAdmin();
  // Two cities never share what was loaded.
  const key = [url, url?.startsWith("/api/admin/") ? cityId : null];
  const keepsOld = (oldUrl: unknown) => (typeof keepPrevious === "function" ? typeof oldUrl === "string" && keepPrevious(oldUrl) : !!keepPrevious);
  const [openedAt] = useState(() => Date.now());
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await callApi<T>("GET", url!, { city: cityId, signal })).data,
    enabled: url !== null && cityReady,
    meta: { fail, quiet },
    placeholderData: (old, oldQuery) => (keepsOld(oldQuery?.queryKey[0]) ? old : undefined),
  });
  return {
    data: fresh && query.dataUpdatedAt < openedAt ? undefined : query.data,
    failed: query.isError,
    status: query.error instanceof ApiError ? query.error.status : null,
    reload: query.refetch,
    // Puts an answer the server just gave on the screen without asking again.
    put: (change: T | ((old: T) => T)) => client.setQueryData<T>(key, (old) => (typeof change === "function" ? old && (change as (old: T) => T)(old) : change)),
  };
}

interface SaveOptions<T> {
  fail: string;
  // The save ends by opening another screen, which loads its own data.
  leaves?: boolean;
  onDone?: (data: T, message: string) => void;
  // Replaces the pop-up message.
  onFail?: (text: string, error: unknown) => void;
}

// Sends a change. Afterwards everything on screen is read again, and everything remembered is checked before it is trusted:
// one change to a booking also moves the counts, the money, the customer and the technician.
export function useSave<T = unknown>({ fail, leaves, onDone, onFail }: SaveOptions<T>) {
  const client = useQueryClient();
  const { cityId } = useAdmin();
  const mutation = useMutation({
    mutationFn: ({ method, url, body }: { method: "POST" | "PUT" | "PATCH" | "DELETE"; url: string; body?: object }) =>
      callApi<T>(method, url, { body, city: cityId }),
    onSuccess: ({ data, message }) => {
      onDone?.(data, message);
      return client.invalidateQueries({ refetchType: leaves ? "none" : "active" });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) return;
      const text = errorText(error, fail);
      if (onFail) onFail(text, error);
      else toast.error(text);
    },
  });
  return {
    send: (method: "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: object) => mutation.mutate({ method, url, body }),
    saving: mutation.isPending,
    // Stays true after a save that leaves the screen, so a second press cannot send it twice.
    saved: mutation.isSuccess,
    savingUrl: mutation.isPending ? mutation.variables.url : null,
    savingBody: mutation.isPending ? mutation.variables.body : undefined,
  };
}
