"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

const CONTACT_URL = "https://x.com/norimkx";

// Shown on the pre-login pages (the same public paths middleware.ts lets
// through) and, once signed in, only on the settings page. Decided by
// pathname rather than session state because the root layout isn't
// re-rendered on client-side navigation (e.g. /register → router.push("/")),
// so a server-side auth check there could go stale.
const VISIBLE_PATHS = new Set(["/login", "/register", "/recover", "/settings"]);

export function Footer() {
  const pathname = usePathname();

  if (!VISIBLE_PATHS.has(pathname)) {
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
