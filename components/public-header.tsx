"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarHeart, LayoutDashboard } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ABOUT_PATH, PUBLIC_PAGE_PATHS } from "@/lib/public-paths";

// Header for the public pages (lib/public-paths.ts), shown in place of the
// signed-in NavBar: the logo leads to the introduction page, and the
// ログイン/新規登録 buttons lead between the pre-login pages (the one for the
// current page is left out).
export function PublicHeader({ signedIn = false }: { signedIn?: boolean }) {
  const pathname = usePathname();

  if (!PUBLIC_PAGE_PATHS.has(pathname)) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60">
      <div className="container flex h-14 items-center justify-between">
        <Link href={ABOUT_PATH} className="flex items-center gap-2 font-bold text-lg">
          <CalendarHeart className="h-5 w-5 text-primary" />
          LiveList
        </Link>
        <nav className="flex items-center gap-1">
          {signedIn ? (
            <Button size="sm" asChild>
              <Link href="/">
                <LayoutDashboard className="h-4 w-4" />
                ダッシュボードへ
              </Link>
            </Button>
          ) : (
            <>
              {pathname !== "/login" && (
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">ログイン</Link>
                </Button>
              )}
              {pathname !== "/register" && (
                <Button size="sm" asChild>
                  <Link href="/register">新規登録</Link>
                </Button>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
