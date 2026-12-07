"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CONTACT_URL } from "@/lib/constants";
import { PRIVACY_PATH, PUBLIC_PAGE_PATHS, TERMS_PATH } from "@/lib/public-paths";

// Shown on the public pages (lib/public-paths.ts — the same paths proxy.ts
// lets through) and, once signed in, only on the settings page. Decided by
// pathname rather than session state because the root layout isn't
// re-rendered on client-side navigation (e.g. /register → router.push("/")),
// so a server-side auth check there could go stale.

export function Footer() {
  const pathname = usePathname();

  if (!PUBLIC_PAGE_PATHS.has(pathname) && pathname !== "/settings") {
    return null;
  }

  return (
    <footer className="mt-8 flex flex-col items-center gap-3 pb-4">
      <Button variant="outline" size="sm" asChild>
        <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" />
          お問い合わせ
        </a>
      </Button>
      <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Link href={TERMS_PATH} className="hover:underline">
          利用規約
        </Link>
        <Link href={PRIVACY_PATH} className="hover:underline">
          プライバシーポリシー
        </Link>
      </nav>
    </footer>
  );
}
