import {
  Building2,
  CalendarCheck,
  History,
  Contact,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Settings,
  ShieldCheck,
  Star,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AdminBadges } from "@/lib/domain/adminBadges";

export interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  // Shown in the bottom bar on phones. Everything else lives in the menu.
  primary: boolean;
  badge?: keyof AdminBadges;
  // Heading in the side bar and menu. The daily work has none.
  group?: "Records" | "Set up";
  // Hidden from co-admins.
  ownerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "Home", Icon: LayoutDashboard, primary: true },
  { href: "/admin/bookings", label: "Bookings", Icon: CalendarCheck, primary: true, badge: "newBookings" },
  { href: "/admin/technicians", label: "Team", Icon: Users, primary: true },
  { href: "/admin/warranty", label: "Guarantee", Icon: ShieldCheck, primary: true, badge: "pendingClaims" },
  { href: "/admin/finance", label: "Money", Icon: Wallet, primary: true },
  { href: "/admin/customers", label: "Customers", Icon: Contact, primary: false, group: "Records" },
  { href: "/admin/reviews", label: "Reviews", Icon: Star, primary: false, group: "Records" },
  { href: "/admin/notifications", label: "Messages", Icon: MessageSquare, primary: false, group: "Records", badge: "failedMessages" },
  { href: "/admin/activity", label: "Activity", Icon: History, primary: false, group: "Records", ownerOnly: true },
  { href: "/admin/services", label: "Services", Icon: Wrench, primary: false, group: "Set up" },
  { href: "/admin/stores", label: "Stores", Icon: Building2, primary: false, group: "Set up" },
  { href: "/admin/service-areas", label: "Cities", Icon: MapPin, primary: false, group: "Set up", ownerOnly: true },
  { href: "/admin/settings", label: "Settings", Icon: Settings, primary: false, group: "Set up" },
];

export const isActivePath = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
