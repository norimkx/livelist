import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import type { UserRole } from "@prisma/client";

export type CurrentUser = {
  id: string;
  username: string;
  role: UserRole;
};

/**
 * Resolves the authenticated user from the session cookie, checking `status`
 * against the DB so a lock takes effect immediately rather than waiting for
 * the (up to 30-day) token to expire. Returns null if not logged in, the
 * cookie is invalid/expired, or the account is locked.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, username: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return null;

  return { id: user.id, username: user.username, role: user.role };
}

export async function getCurrentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

/** For Server Actions/pages that must be authenticated; redirects otherwise. */
export async function requireUserId(): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) {
    try {
      // Best-effort cleanup: only Server Actions/Route Handlers may mutate
      // cookies, but this is also called from Server Component page bodies
      // (e.g. an already-locked user loading a page), where it throws. The
      // redirect below is what actually matters in that case.
      (await cookies()).delete(SESSION_COOKIE_NAME);
    } catch {}
    redirect("/login");
  }
  return userId;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}
