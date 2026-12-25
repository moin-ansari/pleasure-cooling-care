"use client";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError, errorText } from "@/components/custom/data/api";

declare module "@tanstack/react-query" {
  interface Register {
    // `fail`: what to say when loading fails. Leave it out when the screen shows the problem itself.
    // `quiet`: answers the screen handles itself, such as 404 for "not found".
    queryMeta: { fail?: string; quiet?: number[] };
  }
}

const statusOf = (error: unknown) => (error instanceof ApiError ? error.status : 0);

// Screens show what was loaded last time at once, then check the server for anything newer every time they open.
// The memory lives only in this browser tab and is gone after logging out.
const makeClient = () =>
  new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        const { fail, quiet = [] } = query.meta ?? {};
        const status = statusOf(error);
        if (!fail || status === 401 || quiet.includes(status)) return;
        const text = errorText(error, fail);
        toast.error(text, { id: text });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 0,
        networkMode: "always",
        refetchOnReconnect: true,
        // One more try when the connection or the server failed. A clear "no" is not asked again.
        retry: (count, error) => count < 1 && (statusOf(error) === 0 || statusOf(error) >= 500),
        retryDelay: 500,
      },
      // Offline, a save fails at once. It must never wait and go out later without the person knowing.
      mutations: { networkMode: "always", retry: false },
    },
  });

export default function DataProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
