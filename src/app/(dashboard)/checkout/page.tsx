import type { Metadata } from "next";
import Link from "next/link";
import CheckoutSteps from "@/components/custom/CheckoutSteps";
import CheckoutForm from "@/components/custom/CheckoutForm";
import { getStorefrontAreas, getStorefrontServices } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [services, areas] = await Promise.all([getStorefrontServices(), getStorefrontAreas()]);
  return (
    <main className="page pb-24 pt-6 lg:min-h-[70vh] lg:py-10">
      <h1 className="mb-4 text-xl font-bold text-slate-900 lg:text-2xl">Checkout</h1>
      <CheckoutSteps at={1} />
      <CheckoutForm services={services} areas={areas} />
      {/* Always rendered (not gated on the cart being loaded) so this notice is present regardless of
          client-side cart state. */}
      <p className="text-xs text-muted-foreground">
        By booking you agree to our{" "}
        <Link href="/terms" className="text-blue-700 underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-blue-700 underline">
          Privacy Policy
        </Link>
        . We use your name, number and address only to arrange and contact you about this booking.
      </p>
    </main>
  );
}
