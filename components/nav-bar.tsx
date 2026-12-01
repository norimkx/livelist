"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarHeart, LogOut } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/actions/auth";
import { isNavLinkActive, navLinks } from "@/components/nav-links";

const HIDDEN_PATHS = new Set(["/login", "/register", "/recover"]);

export function NavBar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  if (HIDDEN_PATHS.has(pathname)) {
    return null;
  }

  const links = navLinks.filter((link) => !link.adminOnly || isAdmin);

  async function handleLogout() {
    await logout();
    // Full navigation (not router.push) so the cleared session cookie is
    // picked up by the proxy and every Server Component on the next load.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- cookie 変更を反映させるため意図的に全リロードする
    window.location.href = "/login";
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60">
      <div className="container flex h-14 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <CalendarHeart className="h-5 w-5 text-primary" />
          LiveList
        </Link>
        <nav className="flex items-center gap-1">
          <div className="hidden items-center gap-1 sm:flex">
            {links.map(({ href, label, icon: Icon }) => {
              const active = isNavLinkActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
          <Button variant="ghost" size="sm" onClick={() => handleLogout()}>
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">ログアウト</span>
          </Button>
        </nav>
      </div>
    </header>
  );
}
