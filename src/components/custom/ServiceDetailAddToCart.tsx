"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/components/custom/useAddToCart";
import type { ServiceGroup } from "@/lib/serviceGroups";
import { rupees } from "@/lib/money";

// The details page's real variant picker: one selectable card per subtype, with its price when the prices differ, and a
// single "Add to cart" button that adds whichever one is selected — the full version of the choice a
// compact grid card can't fit (that card just links here instead).
export default function ServiceDetailAddToCart({ group, serviceId }: { group: ServiceGroup; serviceId: string }) {
  const add = useAddToCart();
  const [index, setIndex] = useState(Math.max(0, group.serviceIds.indexOf(serviceId)));
  const multi = group.subTypes.length > 1;
  const pricesVary = group.prices.some((p) => p !== group.prices[0]);

  return (
    <div className="grid gap-3">
      {multi && (
        <div className="grid grid-cols-2 gap-2">
          {group.subTypes.map((t, i) => (
            <button
              key={t}
              type="button"
              onClick={() => setIndex(i)}
              aria-pressed={index === i}
              className={`rounded-xl border p-3 text-left transition-colors ${
                index === i ? "border-blue-700 bg-blue-50 ring-2 ring-blue-200" : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">{t}</p>
              {pricesVary && <p className="mt-0.5 text-lg font-bold text-slate-900">{rupees(group.prices[i])}</p>}
            </button>
          ))}
        </div>
      )}

      {/* When the types cost different amounts, each price is already on its own box above. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {!pricesVary && <p className="text-2xl font-bold text-slate-900">{rupees(group.prices[0])}</p>}
        <Button size="lg" className="h-12 px-8 text-base font-semibold" onClick={() => add(group.serviceIds[index])}>
          Add to cart
        </Button>
      </div>
    </div>
  );
}
