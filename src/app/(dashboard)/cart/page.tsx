import type { Metadata } from "next";
import CartView from "@/components/custom/CartView";
import { getStorefrontServices } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const services = await getStorefrontServices();
  return (
    <main className="page pb-24 pt-6 lg:min-h-[70vh] lg:py-10">
      <h1 className="mb-4 text-xl font-bold text-slate-900 lg:text-2xl">Your cart</h1>
      <CartView services={services} />
    </main>
  );
}
