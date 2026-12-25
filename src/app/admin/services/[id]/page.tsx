"use client";
import React, { use } from "react";
import ServiceForm from "@/components/custom/admin/serviceForm";
import { useApi } from "@/components/custom/data/useApi";
import { ListSkeleton, PageTitle } from "@/components/custom/admin/ui";
import type { ServiceItem } from "@/types/service";

export default function EditServicePage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { data: service, status } = useApi<ServiceItem>(`/api/services/${params.id}`, { fail: "Could not load the service", quiet: [404], fresh: true });

  if (status === 404) {
    return <PageTitle back={{ href: "/admin/services", label: "Services" }} title="Service not found" sub="It may have been deleted." />;
  }
  if (!service) return <ListSkeleton rows={3} />;
  return <ServiceForm service={service} />;
}
