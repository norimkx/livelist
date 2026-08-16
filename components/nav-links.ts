import { BarChart3, HandCoins, LayoutDashboard, ListMusic } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navLinks: NavLink[] = [
  { href: "/", label: "ダッシュボード", icon: LayoutDashboard },
  { href: "/events", label: "ライブ記録", icon: ListMusic },
  { href: "/recap", label: "サマリー", icon: BarChart3 },
  { href: "/settlements", label: "精算", icon: HandCoins },
];

export function isNavLinkActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
