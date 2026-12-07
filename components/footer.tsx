"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PUBLIC_PAGE_PATHS } from "@/lib/public-paths";

const CONTACT_URL = "https://x.com/norimkx";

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
    <footer className="mt-8 flex justify-center pb-4">
      <Button variant="outline" size="sm" asChild>
        <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" />
          お問い合わせ
        </a>
      </Button>
    </footer>
  );
}
