import React from "react";
import { rupees } from "@/lib/money";

// On phones and tablets the total and the next button stay in reach, just above the menu. A laptop has them beside the page.
export default function CheckoutBar({ total, children }: { total: number; children: React.ReactNode }) {
  return (
    <div className="action-bar fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] z-30 border-t bg-white py-2.5 shadow-[0_-6px_16px_rgba(15,23,42,0.06)] lg:hidden">
      <div className="page flex items-center justify-between gap-4">
        <p className="text-xs text-slate-600">
          Total <span className="block text-xl font-bold leading-6 text-slate-900">{rupees(total)}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
