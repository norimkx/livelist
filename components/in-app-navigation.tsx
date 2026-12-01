"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

// Module-level (not React state): it must survive the page component
// unmounting/remounting across client-side navigations, and reset on a full
// document load — which is exactly the lifetime of a client JS module.
let currentPathname: string | null = null;
let hasNavigatedInApp = false;

/**
 * Mounted once in the root layout. Records whether this document has seen a
 * client-side route change, i.e. whether the history entry before the current
 * page is (most likely) one of our own pages rather than an external page or
 * nothing at all (a URL opened from the ics feed, after login, a reload...).
 */
export function InAppNavigationTracker() {
  const pathname = usePathname();
  React.useEffect(() => {
    if (currentPathname !== null && currentPathname !== pathname) {
      hasNavigatedInApp = true;
    }
    currentPathname = pathname;
  }, [pathname]);
  return null;
}

/**
 * Leaves the current page the way a "close" should: `router.back()` when we
 * got here from inside the app (so the previous page comes back with its URL
 * state, and the closed page isn't left in history ahead of it), otherwise
 * `router.replace(fallback)` so "back" doesn't return to the closed page.
 */
export function useCloseToPreviousPage(fallback: string) {
  const router = useRouter();
  return React.useCallback(() => {
    if (hasNavigatedInApp) {
      router.back();
    } else {
      router.replace(fallback);
    }
  }, [router, fallback]);
}
