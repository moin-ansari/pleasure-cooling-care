"use client";
import { ratingColor } from "@/lib/ratingColor";
import Image from "next/image";
import React from "react";
import Link from "next/link";
import { Check, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/components/custom/useAddToCart";
import { groupServices, ratingKey, type ServiceGroup } from "@/lib/serviceGroups";
import type { ReviewSummary, ServiceRatings } from "@/lib/domain/reviews";
import { durationRange } from "@/lib/words";
import type { ServiceItem } from "@/types/service";
import { rupees } from "@/lib/money";

const FALLBACK_IMAGE = "/service_half1.jpeg";

// One-line feature tags for the compact card — deliberately separate from the service's own `desc`
// (which stays full-length for the Details page). Exactly 2 per service, sized to read as a real phrase
// (not a two-word fragment) while still staying safely under one line at the card's narrowest width; a
// serviceType with no entry just skips the feature list rather than falling back to the long text and
// re-introducing the wrapping problem.
const SHORT_FEATURES: Record<string, string[]> = {
  "AC Repair": ["Price is the visit fee", "Parts cost upfront"],
  "AC Install": ["Free wall drilling", "Leak-proof piping"],
  "AC Uninstall": ["Safe unit removal", "Area left spotless"],
  "Anti-rust deep clean AC service": ["Anti-rust spray", "Improves cooling"],
  "Gas leak fix & refill": ["Leak testing & fix", "Gas refill included"],
  "Fridge gas leak fix & refill": ["Leak testing & fix", "Gas refill included"],
  "Refrigerator Repair": ["Price is the visit fee", "Parts cost upfront"],
  "Washing Machine Repair": ["Price is the visit fee", "Parts cost upfront"],
  "Washing Machine Deep Clean": ["Drum deep cleaning", "Exterior wipe-down"],
  "Washing Machine Install": ["Pipes connected", "Levelled and tested"],
  "Geyser Repair": ["Price is the visit fee", "Parts cost upfront"],
  "Geyser Descaling": ["Scale removed", "Heats faster"],
  "Geyser Install": ["Drilling included", "Leak check done"],
  "Geyser Uninstall": ["Safe removal", "Water points closed"],
};

// A single "Add" button when the group is exactly one service — it adds directly, no picker needed.
// When the group has more than one subtype (so which one to add is a real choice, e.g. AC Uninstall:
// Split vs Window are priced differently), "Add" instead opens the Details page, which has the full
// variant picker — a compact card has no honest way to offer "Split" or "Window" as if they were two
// separate one-tap products.
function AddToCartButton({ group }: { group: ServiceGroup }) {
  const add = useAddToCart();

  if (group.subTypes.length > 1) {
    return (
      <Button asChild variant="default" className="tap z-10 h-9 shrink-0 rounded-lg px-3.5 text-[13px] font-semibold sm:px-5 sm:text-sm">
        <Link href={`/services/${cheapestId(group)}`}>Add</Link>
      </Button>
    );
  }

  return (
    <Button
      variant="default"
      className="tap z-10 h-9 shrink-0 rounded-lg px-3.5 text-[13px] font-semibold sm:px-5 sm:text-sm"
      onClick={() => add(group.serviceIds[0])}
    >
      Add
    </Button>
  );
}

// The card shows the lowest price, so its page opens with that type chosen.
const cheapestId = (g: ServiceGroup) => g.serviceIds[g.prices.indexOf(Math.min(...g.prices))];

// Sits on the photo. Nothing until this service has a review of its own.
function Rating({ of }: { of?: ReviewSummary }) {
  if (!of) return null;
  return (
    <span
      className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-900 sm:text-[13px]"
      role="img"
      aria-label={`Rated ${of.average.toFixed(1)} out of 5 by our customers`}
    >
      <Star className={`h-3 w-3 fill-current ${ratingColor(of.average)}`} aria-hidden="true" />
      {of.average.toFixed(1)}
    </span>
  );
}

// Service cards, 2 across on a phone and up to 4 on a laptop. Top to bottom: photo with the rating, name with types and time,
// what is included, then the price over Details on the left and Add on the right. Each part shares its row with the cards
// beside it (subgrid), so everything lines up even when one name needs two lines.
const ServiceCard = ({ services, ratings }: { services: ServiceItem[]; ratings: ServiceRatings }) => {
  const groups = groupServices(services);

  if (groups.length === 0) {
    return <div className="flex h-40 w-full items-center justify-center text-muted-foreground">Services will be listed here soon.</div>;
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
      {groups.map((element) => {
        const time = durationRange(element.durations);
        return (
          <div
            key={element.key}
            className="relative row-span-4 grid grid-rows-subgrid gap-y-0 overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="relative aspect-[4/3] w-full bg-slate-100">
              <Image src={element.image || FALLBACK_IMAGE} alt="" fill sizes="(max-width: 640px) 50vw, 300px" className="object-cover" />
              <Rating of={ratings[ratingKey(element.category, element.serviceType)]} />
            </div>

            <div className="px-2.5 pt-2.5 sm:px-3.5 sm:pt-3">
              <h3 className="text-sm font-bold leading-[18px] text-slate-900 sm:text-base sm:leading-[22px]">{element.serviceType}</h3>
              {/* Each part carries its dot in a left margin that is cut off, so no dot is left over when the time moves to a new line. */}
              <div className="mt-0.5 overflow-hidden text-xs text-slate-500 sm:text-[13px] sm:leading-[18px]">
                <p className="-ml-3 flex flex-wrap">
                  <span className="pl-3">{element.subTypes.join(" / ")}</span>
                  {time && <span className="relative whitespace-nowrap pl-3 before:absolute before:left-1 before:content-['·']">{time}</span>}
                </p>
              </div>
            </div>

            <ul className="grid content-start gap-1 px-2.5 pt-2 text-xs text-slate-600 sm:px-3.5 sm:text-[13px] sm:leading-[18px]">
              {(SHORT_FEATURES[element.serviceType] ?? []).map((line) => (
                <li key={line} className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden="true" />
                  {line}
                </li>
              ))}
              {element.warrantyDays > 0 && (
                <li className="flex items-start gap-1.5 font-semibold text-emerald-700">
                  <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  {element.warrantyDays}-day guarantee
                </li>
              )}
            </ul>

            <div className="flex items-center justify-between gap-1.5 px-2.5 pb-2.5 pt-3 sm:px-3.5 sm:pb-3.5">
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-1">
                  {/* "From" whenever the card covers more than one type, as the price can differ by type. */}
                  {element.subTypes.length > 1 && <span className="text-[11px] leading-none text-slate-500 sm:text-xs sm:leading-none">From</span>}
                  <span className="text-base font-bold text-slate-900 sm:text-xl sm:leading-6">{rupees(Math.min(...element.prices))}</span>
                </p>
                {/* This link covers the whole card, so a tap on the photo or name opens the service too. Add sits above it. */}
                <Link
                  href={`/services/${cheapestId(element)}`}
                  aria-label={`Details of ${element.serviceType}`}
                  className="text-[13px] font-semibold text-blue-700 after:absolute after:inset-0 hover:underline sm:text-sm"
                >
                  Details
                </Link>
              </div>
              <AddToCartButton group={element} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ServiceCard;
