"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { isNavLinkActive, navLinks } from "@/components/nav-links";
import { isEventFormPath } from "@/lib/event-url";

const HIDDEN_PATHS = new Set(["/login", "/register", "/recover"]);

export function BottomNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  // The event create/edit pages pin their own キャンセル/登録 bar to the
  // bottom of the screen on mobile (components/events/event-form.tsx).
  if (HIDDEN_PATHS.has(pathname) || isEventFormPath(pathname)) {
    return null;
  }

  const links = navLinks.filter((link) => !link.adminOnly || isAdmin);

  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60",
        "pb-[env(safe-area-inset-bottom)]",
        "sm:hidden"
      )}
    >
      <div className="flex h-14 items-stretch justify-around">
        {links.map(({ href, label, icon: Icon }) => {
          const active = isNavLinkActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.5rem] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="w-full truncate text-center">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
