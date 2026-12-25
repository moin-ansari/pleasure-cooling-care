import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { APPLIANCE_CATEGORIES, CATEGORY_SLUGS, type ApplianceCategoryValue } from "@/constants/appliances";
import type { ServiceAreaItem } from "@/lib/domain/serviceAreas";
import { districtSlug } from "@/lib/storefront";
import { BUSINESS } from "@/constants/business";
import type { ServiceItem } from "@/types/service";

const SHORT_NAMES: Record<ApplianceCategoryValue, string> = {
  AC: "AC",
  REFRIGERATOR: "Fridge",
  WASHING_MACHINE: "Washing machine",
  GEYSER: "Geyser",
};

// Internal links to every district and appliance page that has services. Plain links, so crawlers can follow them.
export default function CoverageLinks({
  areas,
  services,
  heading = "Areas we serve",
  excludeAreaId,
}: {
  areas: ServiceAreaItem[];
  services: ServiceItem[];
  heading?: string;
  excludeAreaId?: string;
}) {
  const categories = APPLIANCE_CATEGORIES.filter((c) => services.some((s) => s.applianceCategory === c));
  const shown = excludeAreaId ? areas.filter((a) => a.id !== excludeAreaId) : areas;
  if (shown.length === 0 || categories.length === 0) return null;

  const alone = shown.length === 1;
  return (
    <section aria-labelledby="coverage-heading" className="page">
      <div className="grid gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-5 lg:grid-cols-[300px_1fr] lg:gap-x-8 lg:gap-y-2 lg:p-7">
        <h2 id="coverage-heading" className="section-title lg:self-end">
          {heading}
        </h2>
        <div className={`grid gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${alone ? "" : "sm:grid-cols-2"}`}>
          {shown.map((area) => (
            <div key={area.id} className="rounded-xl border border-blue-100 bg-white px-4 pb-1.5 pt-4 lg:px-5 lg:pb-2 lg:pt-5">
              <div className="mb-3.5 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold leading-snug text-slate-900">
                    <Link href={`/${districtSlug(area.district)}`} className="tap hover:underline">
                      {area.district}
                    </Link>
                  </h3>
                  <p className="text-[13px] text-slate-500">{area.state}</p>
                </div>
              </div>
              <ul className={alone ? "grid sm:grid-cols-2 sm:gap-x-8" : ""}>
                {categories.map((c: ApplianceCategoryValue) => (
                  <li key={c} className="border-t">
                    <Link
                      href={`/${districtSlug(area.district)}/${CATEGORY_SLUGS[c]}`}
                      className="flex h-11 items-center justify-between gap-2 text-[15px] font-medium text-slate-900 hover:text-blue-700"
                    >
                      <span>
                        {SHORT_NAMES[c]} repair<span className="sr-only"> in {area.district}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          Not sure we reach you?{" "}
          <a href={`tel:+91${BUSINESS.phone}`} className="tap font-semibold text-blue-700 underline-offset-4 hover:underline">
            Call us
          </a>
        </p>
      </div>
    </section>
  );
}
