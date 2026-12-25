import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";

const STEPS = ["Cart", "Details", "Confirm"];

// Shows how far the order has come: 0 is the cart, 1 the details. Confirm is the window that opens after the details.
export default function CheckoutSteps({ at }: { at: 0 | 1 }) {
  return (
    <ol aria-label="Order steps" className="mb-5 flex flex-wrap items-center gap-y-2 text-[13px] font-semibold text-slate-600">
      {STEPS.map((name, i) => (
        <li
          key={name}
          aria-current={i === at ? "step" : undefined}
          className={`flex items-center gap-2 ${i <= at ? "text-slate-900" : ""} ${i > 0 ? "before:ml-2.5 before:mr-1 before:h-0.5 before:w-8 before:bg-blue-200 max-[359px]:before:ml-1.5 max-[359px]:before:mr-0 max-[359px]:before:w-3 sm:before:w-16" : ""}`}
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${i <= at ? "bg-blue-700 text-white" : "bg-slate-100"}`}
            aria-hidden="true"
          >
            {i < at ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
          </span>
          {i < at ? (
            <Link href="/cart" className="tap hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
        </li>
      ))}
    </ol>
  );
}
