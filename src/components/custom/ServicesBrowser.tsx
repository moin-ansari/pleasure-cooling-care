"use client";
import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import CategoryGrid from "@/components/custom/CategoryGrid";
import ServiceCard from "@/components/custom/serviceCard";
import { APPLIANCE_CATEGORIES, CATEGORY_LABELS, type CategoryFilter } from "@/constants/appliances";
import type { ServiceRatings } from "@/lib/domain/reviews";
import type { ServiceItem } from "@/types/service";

// The chosen appliance is kept in the address (/home?appliance=geyser), so going back from a service returns to the same list.
function ApplianceFromAddress({ onChange }: { onChange: (c: CategoryFilter) => void }) {
  const asked = useSearchParams().get("appliance")?.toUpperCase();
  useEffect(() => onChange(APPLIANCE_CATEGORIES.find((c) => c === asked) ?? "all"), [asked, onChange]);
  return null;
}

// Category grid + the services list, sharing one filter so tapping a category narrows the grid below.
// Search is hidden for now (easy to bring back — this only removed the input, the data flow is unchanged).
export default function ServicesBrowser({ services, ratings }: { services: ServiceItem[]; ratings: ServiceRatings }) {
  const [category, setCategory] = useState<CategoryFilter>("all");

  const choose = useCallback((c: CategoryFilter) => {
    setCategory(c);
    window.history.replaceState(null, "", c === "all" ? "/home" : `/home?appliance=${c.toLowerCase()}`);
  }, []);

  const filtered = useMemo(() => {
    if (category === "all") return services;
    return services.filter((s) => s.applianceCategory === category);
  }, [services, category]);

  return (
    <>
      <Suspense fallback={null}>
        <ApplianceFromAddress onChange={setCategory} />
      </Suspense>
      <CategoryGrid services={services} value={category} onChange={choose} />

      <section id="services" aria-labelledby="services-heading" className="page scroll-mt-4">
        <h2 id="services-heading" className="section-title mb-4">
          {category !== "all" ? `${CATEGORY_LABELS[category]} services` : "Services"}
        </h2>
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">
            No services here yet.{" "}
            <button type="button" className="text-blue-700 underline" onClick={() => choose("all")}>
              Clear filter
            </button>
            .
          </p>
        ) : (
          <ServiceCard services={filtered} ratings={ratings} />
        )}
      </section>
    </>
  );
}
