"use client";
import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ServiceForm from "@/components/custom/admin/serviceForm";
import { useApi } from "@/components/custom/data/useApi";
import { ListSkeleton } from "@/components/custom/admin/ui";
import type { ServiceItem } from "@/types/service";

function NewService() {
  const copy = useSearchParams().get("copy");
  const { data: source, failed } = useApi<ServiceItem>(copy ? `/api/services/${copy}` : null, { fail: "Could not find the service to copy", fresh: true });

  if (copy && !source && !failed) return <ListSkeleton rows={3} />;
  return <ServiceForm copyOf={source} />;
}

export default function NewServicePage() {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <NewService />
    </Suspense>
  );
}
