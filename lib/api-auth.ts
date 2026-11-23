import { prisma } from "@/lib/prisma";
import { hashApiToken, parseBearerToken } from "@/lib/api-tokens";

// lastUsedAt is informational only (shown on /settings), so skip the write
// when it was already bumped recently rather than updating on every request.
const LAST_USED_UPDATE_INTERVAL_MS = 60 * 1000;

/**
 * Resolves the userId for an AI-API request from its bearer token. Like
 * lib/session.ts's getCurrentUser, it re-checks the user's `status` on every
 * call so an Admin's lock takes effect immediately for API access too.
 * Returns null for a missing/unknown token or a locked user.
 */
export async function authenticateApiRequest(request: Request): Promise<string | null> {
  const token = parseBearerToken(request.headers.get("authorization"));
  if (!token) return null;

  const apiToken = await prisma.apiToken.findUnique({
    where: { tokenHash: hashApiToken(token) },
    select: { id: true, lastUsedAt: true, user: { select: { id: true, status: true } } },
  });
  if (!apiToken || apiToken.user.status !== "ACTIVE") return null;

  const now = new Date();
  if (!apiToken.lastUsedAt || now.getTime() - apiToken.lastUsedAt.getTime() > LAST_USED_UPDATE_INTERVAL_MS) {
    try {
      await prisma.apiToken.update({ where: { id: apiToken.id }, data: { lastUsedAt: now } });
    } catch {
      // Best-effort bookkeeping; never fail the request over it.
    }
  }

  return apiToken.user.id;
}
