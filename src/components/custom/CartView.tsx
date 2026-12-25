"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/custom/CartProvider";
import CheckoutBar from "@/components/custom/CheckoutBar";
import CheckoutSteps from "@/components/custom/CheckoutSteps";
import PaymentNote from "@/components/custom/PaymentNote";
import { isRepair } from "@/constants/problems";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { MAX_QTY_PER_LINE, MAX_TOTAL_UNITS } from "@/lib/cart";
import type { ServiceItem } from "@/types/service";
import { rupees } from "@/lib/money";

const FALLBACK_IMAGE = "/service_half1.jpeg";

function CartPhoto({ service }: { service?: ServiceItem }) {
  const box = "relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-xl bg-slate-100 lg:h-20 lg:w-20";
  const photo = <Image src={service?.image || FALLBACK_IMAGE} alt="" fill sizes="80px" className="object-cover" />;
  if (!service) return <div className={box}>{photo}</div>;
  // The name beside it is the same link, so this one is skipped by the keyboard and screen readers.
  return (
    <Link href={`/services/${service.id}`} className={box} tabIndex={-1} aria-hidden="true">
      {photo}
    </Link>
  );
}

export default function CartView({ services }: { services: ServiceItem[] }) {
  const { lines, setQty, remove, hydrated } = useCart();
  const byId = new Map(services.map((s) => [s.id, s]));

  // The saved cart loads a moment after the page. Until then, do not claim it is empty.
  if (!hydrated) return <div className="min-h-40" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-3 py-16 text-center">
        <ShoppingCart className="h-10 w-10 text-slate-300" aria-hidden="true" />
        <p className="text-lg font-semibold text-slate-900">Your cart is empty</p>
        <p className="text-sm text-muted-foreground">Add a service to get started.</p>
        <Button asChild className="mt-2">
          <Link href="/home#services">Browse services</Link>
        </Button>
      </div>
    );
  }

  const resolved = lines.map((l) => ({ line: l, service: byId.get(l.serviceId) }));
  const total = resolved.reduce((n, { line, service }) => n + (service ? service.price * line.qty : 0), 0);
  // Only what can still be booked counts towards the limit.
  const units = resolved.reduce((n, { line, service }) => n + (service ? line.qty : 0), 0);
  const atCap = units >= MAX_TOTAL_UNITS;
  const tooMany = units > MAX_TOTAL_UNITS;

  const next = (className?: string) =>
    units > 0 && !tooMany ? (
      <Button asChild size="lg" className={className}>
        <Link href="/checkout">Continue</Link>
      </Button>
    ) : (
      <Button size="lg" className={className} disabled>
        Continue
      </Button>
    );

  return (
    <>
      <CheckoutSteps at={0} />
      <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8">
        <div>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-white">
            {resolved.map(({ line, service }) => (
              <li key={line.serviceId} className="flex items-start gap-3.5 p-3.5 lg:p-4">
                <CartPhoto service={service} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {service ? (
                        <>
                          <Link href={`/services/${service.id}`} className="tap block truncate text-sm font-semibold text-slate-900 hover:underline">
                            {service.serviceType}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {CATEGORY_LABELS[service.applianceCategory]}, {service.applianceSubType}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-amber-700">This service is no longer available.</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(line.serviceId)}
                      aria-label={`Remove ${service?.serviceType ?? "unavailable service"}`}
                      className="tap -m-1 shrink-0 p-1 text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  {service && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-full border">
                        <button
                          type="button"
                          onClick={() => setQty(line.serviceId, line.qty - 1)}
                          aria-label={`Decrease quantity of ${service.serviceType}`}
                          className="tap flex h-7 w-7 items-center justify-center text-slate-600"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-5 text-center text-sm font-medium">{line.qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(line.serviceId, line.qty + 1)}
                          disabled={line.qty >= MAX_QTY_PER_LINE || atCap}
                          aria-label={`Increase quantity of ${service.serviceType}`}
                          className="tap flex h-7 w-7 items-center justify-center text-slate-600 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{rupees(service.price * line.qty)}</p>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {atCap && (
            <p className="mt-2 text-xs text-amber-700">
              An order can have at most {MAX_TOTAL_UNITS} units in total.{tooMany && ` Please remove ${units - MAX_TOTAL_UNITS} to continue.`}
            </p>
          )}
        </div>

        <aside aria-label="Order summary" className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 lg:sticky lg:top-24 lg:mt-0 lg:p-5">
          <p className="mb-3 hidden items-center justify-between border-b border-blue-200 pb-3 text-lg font-bold text-slate-900 lg:flex">
            Total <span>{rupees(total)}</span>
          </p>
          <PaymentNote repairs={resolved.some((r) => r.service && isRepair(r.service.serviceType))} />
          <div className="mt-4 hidden lg:block">{next("w-full")}</div>
        </aside>

        <CheckoutBar total={total}>{next()}</CheckoutBar>
      </div>
    </>
  );
}
