"use client";
import React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useCart } from "@/components/custom/CartProvider";
import { MAX_QTY_PER_LINE, MAX_TOTAL_UNITS } from "@/constants/booking";

// Adds one unit and says what happened. A full cart is refused here, not at the last step of checkout.
export function useAddToCart(): (serviceId: string) => void {
  const { lines, addToCart, totalCount } = useCart();

  return (serviceId) => {
    const inCart = lines.find((l) => l.serviceId === serviceId)?.qty ?? 0;
    const full =
      totalCount >= MAX_TOTAL_UNITS
        ? `Your cart is full. An order can have at most ${MAX_TOTAL_UNITS} units.`
        : inCart >= MAX_QTY_PER_LINE
          ? `You can book at most ${MAX_QTY_PER_LINE} of the same service.`
          : null;
    if (!full) addToCart(serviceId);

    const show = full ? toast.error : toast.success;
    show(
      (t) => (
        <span className="flex items-center gap-3">
          {full ?? "Added to cart"}
          <Link href="/cart" className="shrink-0 font-semibold text-blue-700 underline" onClick={() => toast.dismiss(t.id)}>
            View cart
          </Link>
        </span>
      ),
      { duration: full ? 5000 : 3000 },
    );
  };
}
