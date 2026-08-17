import { BarChart3, HandCoins, LayoutDashboard, ListMusic, Settings, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
};

export const navLinks: NavLink[] = [
  { href: "/", label: "ダッシュボード", icon: LayoutDashboard },
  { href: "/events", label: "ライブ記録", icon: ListMusic },
  { href: "/recap", label: "サマリー", icon: BarChart3 },
  { href: "/settlements", label: "精算", icon: HandCoins },
  { href: "/settings", label: "設定", icon: Settings },
  { href: "/admin", label: "管理", icon: ShieldCheck, adminOnly: true },
];

export function isNavLinkActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
