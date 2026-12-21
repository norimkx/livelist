import { NextResponse, type NextRequest } from "next/server";

import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { unauthenticatedRedirectPath } from "@/lib/next-path";
import { PUBLIC_PAGE_PATHS } from "@/lib/public-paths";

// /api/calendar/[token].ics is a per-user subscription URL fed to calendar
// apps, which can't do an interactive login, so it stays outside the gate on
// purpose (the token itself is the credential, resolved inside the route).
// /api/v1/* and /api/mcp are the AI-facing API, authenticated per request by
// a bearer API token in each route handler (lib/api/http.ts's withApiAuth,
// app/api/mcp/route.ts) instead of the session cookie — they must never be
// reachable without going through that check.
// public/brands/ holds third-party logos (e.g. X's): static and non-sensitive,
// and next/image's optimizer fetches them without the session cookie.
export const config = {
  matcher: [
    "/((?!api/calendar/[^/]+\\.ics|api/v1(?:/|$)|api/mcp$|_next/static|_next/image|robots\\.txt|favicon\\.ico|icon\\.png|apple-icon\\.png|manifest\\.webmanifest|icon-192x192\\.png|icon-512x512\\.png|brands/).*)",
  ],
};

export async function proxy(request: NextRequest) {
  if (PUBLIC_PAGE_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (await verifySessionToken(token)) {
    return NextResponse.next();
  }

  // "/" goes to the public introduction page; anything else carries the
  // original destination through login (see lib/next-path.ts) so a deep
  // link like /events/<id> still lands there afterwards.
  // `_rsc` is the App Router's cache-busting param on client-navigation
  // fetches, not part of the page URL the user meant to visit.
  const original = request.nextUrl.clone();
  original.searchParams.delete("_rsc");
  return NextResponse.redirect(new URL(unauthenticatedRedirectPath(original.pathname, original.search), request.url));
}
