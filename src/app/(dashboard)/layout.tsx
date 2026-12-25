import CartProvider from "@/components/custom/CartProvider";
import Screen from "@/components/custom/Screen";
import StorefrontNav from "@/components/custom/StorefrontNav";

export default function Dashboard({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <CartProvider>
      {/* Along the bottom on phones and tablets, along the top on laptops. */}
      <StorefrontNav />
      <div className="storefront pb-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] lg:pb-0 lg:pt-16">
        <Screen>{children}</Screen>
      </div>
    </CartProvider>
  );
}
