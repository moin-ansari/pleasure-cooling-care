import React from "react";
import { SERVICED_BRANDS } from "@/constants/brands";
import { BUSINESS } from "@/constants/business";

export default function BrandsStrip() {
  return (
    <section aria-labelledby="brands-heading" className="page">
      <div className="grid gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-5 lg:grid-cols-[300px_1fr] lg:gap-x-8 lg:gap-y-2 lg:p-7">
        <h2 id="brands-heading" className="section-title text-balance lg:self-end">
          We service all major brands
        </h2>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-3">
          {SERVICED_BRANDS.map((brand) => (
            <li
              key={brand.name}
              className="flex h-14 items-center justify-center rounded-xl border border-blue-100 bg-white text-[15px] font-bold max-[359px]:text-[13px] lg:h-[4.25rem] lg:text-lg"
              style={{ color: brand.color }}
            >
              {brand.name}
            </li>
          ))}
        </ul>
        <p className="text-sm text-slate-600">
          Brand not listed?{" "}
          <a href={`tel:+91${BUSINESS.phone}`} className="tap font-semibold text-blue-700 underline-offset-4 hover:underline">
            Call us
          </a>
        </p>
      </div>
    </section>
  );
}
