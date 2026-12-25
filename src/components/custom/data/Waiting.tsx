"use client";
import React, { useCallback, useSyncExternalStore } from "react";
import { notifyManager, useQueryClient, type Query } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/components/custom/data/api";

// Loads that belong to the open screen, have given up, and are not answered by the screen itself (such as "not found").
// A login that ran out is already on its way to the login page.
const gaveUp = (query: Query) => {
  const { status, fetchStatus, error } = query.state;
  const code = error instanceof ApiError ? error.status : 0;
  return status === "error" && fetchStatus === "idle" && !!query.meta?.fail && code !== 401 && !query.meta.quiet?.includes(code);
};

// Stands where the information will be. When loading fails it says so and offers another try, instead of looking busy for ever.
export default function Waiting({ children }: { children: React.ReactNode }) {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const failed = useSyncExternalStore(
    useCallback((changed) => cache.subscribe(notifyManager.batchCalls(changed)), [cache]),
    () => cache.findAll({ type: "active", predicate: gaveUp }).length > 0,
    () => false,
  );
  if (!failed) return children;
  return (
    <div role="alert" className="rounded-xl border border-dashed bg-white px-4 py-10 text-center">
      <p className="font-medium text-slate-700">This could not be loaded</p>
      <p className="mt-1 text-sm text-muted-foreground">Check your internet connection and try again.</p>
      <Button variant="outline" className="mt-4" onClick={() => client.refetchQueries({ type: "active", predicate: gaveUp })}>
        Try again
      </Button>
    </div>
  );
}
