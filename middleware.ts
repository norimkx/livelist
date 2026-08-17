import { NextResponse, type NextRequest } from "next/server";

import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

// /api/calendar/[token].ics is a per-user subscription URL fed to calendar
// apps, which can't do an interactive login, so it stays outside the gate on
// purpose (the token itself is the credential, resolved inside the route).
export const config = {
  matcher: [
    "/((?!api/calendar/[^/]+\\.ics|_next/static|_next/image|robots\\.txt|favicon\\.ico|icon\\.png|apple-icon\\.png|manifest\\.webmanifest|icon-192x192\\.png|icon-512x512\\.png).*)",
  ],
};

const PUBLIC_PATHS = new Set(["/login", "/register", "/recover"]);

export async function middleware(request: NextRequest) {
  if (PUBLIC_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (await verifySessionToken(token)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
