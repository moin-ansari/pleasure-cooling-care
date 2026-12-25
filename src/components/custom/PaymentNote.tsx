import React from "react";

// How the customer pays, said the same way in the cart and at checkout.
export default function PaymentNote({ repairs }: { repairs: boolean }) {
  return (
    <div className="grid gap-1.5 text-[13px] leading-normal text-slate-600">
      <p>Pay the technician in cash after the work is done.</p>
      {repairs && <p>For repairs, this is the visit fee. The technician tells you the full cost first, and the fee is taken off your final bill.</p>}
    </div>
  );
}
