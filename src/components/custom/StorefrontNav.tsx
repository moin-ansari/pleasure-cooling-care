"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, Home, MessageCircleQuestion, ShoppingCart, Snowflake } from "lucide-react";
import { useCart } from "@/components/custom/CartProvider";
import { BUSINESS } from "@/constants/business";

// A bar along the bottom on phones and tablets, and a header with the business name on laptops. Help opens WhatsApp for now — a placeholder until it becomes an AI booking chat.
export default function StorefrontNav() {
  const pathname = usePathname();
  const { totalCount } = useCart();

  const items = [
    { key: "home", href: "/home", label: "Home", Icon: Home, active: pathname === "/home" },
    { key: "track", href: "/track", label: "Track & claim", Icon: ClipboardCheck, active: pathname === "/track" },
    { key: "cart", href: "/cart", label: "Cart", Icon: ShoppingCart, active: pathname === "/cart" || pathname === "/checkout", badge: totalCount },
    { key: "help", href: `https://wa.me/91${BUSINESS.whatsapp}`, label: "Help", Icon: MessageCircleQuestion, external: true },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background lg:bottom-auto lg:top-0 lg:border-b lg:border-t-0"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto max-w-md lg:flex lg:h-16 lg:max-w-6xl lg:items-center lg:justify-between lg:px-8">
        <Link href="/home" className="hidden items-center gap-2 text-lg font-semibold text-blue-700 lg:flex">
          <Snowflake className="h-5 w-5" aria-hidden="true" /> {BUSINESS.name}
        </Link>
        <ul className="flex lg:gap-1">
          {items.map(({ key, href, label, Icon, active, badge, external }) => (
            <li key={key} className="flex-1 lg:flex-none">
              <Link
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium lg:min-h-10 lg:flex-row lg:gap-2 lg:rounded-md lg:px-3 lg:text-sm ${active ? "text-blue-700 lg:bg-blue-50" : "text-muted-foreground lg:hover:bg-slate-50"}`}
              >
                <span className="relative">
                  <Icon className="h-6 w-6 lg:h-5 lg:w-5" aria-hidden="true" />
                  {!!badge && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                      {badge}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
