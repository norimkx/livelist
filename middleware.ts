import { NextResponse, type NextRequest } from "next/server";

import { isValidSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

// /api/calendar.ics is a subscription URL fed to calendar apps, which can't
// do an interactive login, so it stays outside the gate on purpose.
export const config = {
  matcher: [
    "/((?!api/calendar\\.ics|_next/static|_next/image|robots\\.txt|favicon\\.ico|icon\\.png|apple-icon\\.png|manifest\\.webmanifest|icon-192x192\\.png|icon-512x512\\.png).*)",
  ],
};

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/login") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (await isValidSessionToken(token)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
