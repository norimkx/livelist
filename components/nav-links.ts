import { BarChart3, LayoutDashboard, ListMusic } from "lucide-react";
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
];

export function isNavLinkActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
