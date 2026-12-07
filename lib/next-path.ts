/**
 * Post-login redirect target. proxy.ts sends unauthenticated requests to
 * /login?next=<original path+query>, and the login page navigates there after
 * a successful passkey login (e.g. so an /events/<id> link from the ics
 * feed still opens that edit page).
 */

import { ABOUT_PATH } from "@/lib/public-paths";

export const NEXT_QUERY_PARAM = "next";

/**
 * Returns `value` only if it's a same-origin absolute path, else "/". Guards
 * against open redirects: "//evil.com" and "/\evil.com" are treated by
 * browsers as protocol-relative URLs to another host, and anything not
 * starting with "/" (e.g. "https://evil.com", "javascript:...") is rejected.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  // Control characters (tab/newline are stripped by URL parsing, which could
  // turn "/\t/evil.com" into "//evil.com").
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}

/** "/login", plus `?next=` when the original destination is worth returning to. */
export function loginPathWithNext(pathname: string, search: string): string {
  const next = pathname + search;
  if (next === "/" || safeNextPath(next) !== next) return "/login";
  return `/login?${NEXT_QUERY_PARAM}=${encodeURIComponent(next)}`;
}

/**
 * Where proxy.ts sends an unauthenticated request: the top page goes to the
 * public introduction page (a first-time visitor has nothing to log in to
 * yet), any other page to the login page with ?next= so a deep link still
 * lands there after signing in.
 */
export function unauthenticatedRedirectPath(pathname: string, search: string): string {
  if (pathname === "/") return ABOUT_PATH;
  return loginPathWithNext(pathname, search);
}
