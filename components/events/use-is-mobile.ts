"use client";

import * as React from "react";

// Matches Tailwind's default `sm` breakpoint (640px), so this agrees with
// any `sm:` responsive classes used alongside it.
const MOBILE_QUERY = "(max-width: 639px)";

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const getSnapshot = () => window.matchMedia(MOBILE_QUERY).matches;
// Server render (and hydration) assume desktop; the real value takes over right after.
const getServerSnapshot = () => false;

export function useIsMobile(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
