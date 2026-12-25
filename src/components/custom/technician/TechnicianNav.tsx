"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MdWorkOutline, MdPersonOutline, MdCurrencyRupee } from "react-icons/md";

const ITEMS = [
  { href: "/technician", label: "Jobs", Icon: MdWorkOutline, match: (p: string) => p === "/technician" || p.startsWith("/technician/jobs") },
  { href: "/technician/earnings", label: "Earnings", Icon: MdCurrencyRupee, match: (p: string) => p.startsWith("/technician/earnings") },
  { href: "/technician/profile", label: "Profile", Icon: MdPersonOutline, match: (p: string) => p.startsWith("/technician/profile") },
];

// Along the bottom on phones and tablets, inside the blue header on laptops.
export default function TechnicianNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Technician"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background lg:pointer-events-none lg:bottom-auto lg:top-0 lg:border-0 lg:bg-transparent"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto flex max-w-md md:max-w-2xl lg:h-14 lg:max-w-5xl lg:items-center lg:justify-end lg:gap-1 lg:px-4">
        {ITEMS.map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="flex-1 lg:pointer-events-auto lg:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium lg:min-h-10 lg:flex-row lg:gap-2 lg:rounded-md lg:px-3 lg:text-sm lg:text-white ${
                  active ? "text-blue-700 lg:bg-blue-900" : "text-muted-foreground lg:hover:bg-blue-800"
                }`}
              >
                <Icon className="h-6 w-6 lg:h-5 lg:w-5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
