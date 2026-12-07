import { prisma } from "@/lib/prisma";
import { hashApiToken, parseBearerToken } from "@/lib/api-tokens";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { rateLimiters } from "@/lib/rate-limit-policies";
import { fingerprint, logSecurityEvent } from "@/lib/security-log";

// lastUsedAt is informational only (shown on /settings), so skip the write
// when it was already bumped recently rather than updating on every request.
const LAST_USED_UPDATE_INTERVAL_MS = 60 * 1000;

export type ApiAuthResult =
  | { ok: true; userId: string; tokenId: string }
  | { ok: false; reason: "unauthorized" }
  | { ok: false; reason: "rate_limited"; retryAfterSec: number };

/**
 * Resolves the caller of an AI-API request from its bearer token. Like
 * lib/session.ts's getCurrentUser, it re-checks the user's `status` on every
 * call so an Admin's lock takes effect immediately for API access too.
 *
 * Unknown tokens count toward a per-IP failure limit; once an IP is blocked
 * it's rejected before the DB lookup, so token guessing costs us nothing.
 */
export async function authenticateApiRequest(request: Request): Promise<ApiAuthResult> {
  const token = parseBearerToken(request.headers.get("authorization"));
  if (!token) return { ok: false, reason: "unauthorized" };

  const ip = clientIpFromHeaders(request.headers);
  const blocked = rateLimiters.apiAuthFailureByIp.isBlocked(ip);
  if (blocked.blocked) return { ok: false, reason: "rate_limited", retryAfterSec: blocked.retryAfterSec };

  const apiToken = await prisma.apiToken.findUnique({
    where: { tokenHash: hashApiToken(token) },
    select: { id: true, lastUsedAt: true, user: { select: { id: true, status: true } } },
  });
  if (!apiToken) {
    const path = new URL(request.url).pathname;
    logSecurityEvent("api_token_invalid", { ip, path, token: fingerprint(token) });
    if (rateLimiters.apiAuthFailureByIp.recordFailure(ip).nowBlocked) {
      logSecurityEvent("rate_limited", { limiter: "apiAuthFailureByIp", ip, path }, { notify: true, notifyKey: ip });
    }
    return { ok: false, reason: "unauthorized" };
  }
  if (apiToken.user.status !== "ACTIVE") return { ok: false, reason: "unauthorized" };

  const now = new Date();
  if (!apiToken.lastUsedAt || now.getTime() - apiToken.lastUsedAt.getTime() > LAST_USED_UPDATE_INTERVAL_MS) {
    try {
      await prisma.apiToken.update({ where: { id: apiToken.id }, data: { lastUsedAt: now } });
    } catch {
      // Best-effort bookkeeping; never fail the request over it.
    }
  }

  return { ok: true, userId: apiToken.user.id, tokenId: apiToken.id };
}

/**
 * Counts `cost` requests (an MCP batch's message count, otherwise 1) against
 * the token's per-minute and per-hour quotas. Returns the seconds to wait
 * when over either, or null to proceed.
 */
export function consumeApiQuota(auth: { userId: string; tokenId: string }, cost = 1): number | null {
  const results = [
    { limiter: "apiByTokenPerMinute", result: rateLimiters.apiByTokenPerMinute.consume(auth.tokenId, cost) },
    { limiter: "apiByTokenPerHour", result: rateLimiters.apiByTokenPerHour.consume(auth.tokenId, cost) },
  ];
  let retryAfterSec: number | null = null;
  for (const { limiter, result } of results) {
    if (result.allowed) continue;
    if (result.crossed) {
      logSecurityEvent(
        "rate_limited",
        { limiter, userId: auth.userId, tokenId: auth.tokenId },
        { notify: true, notifyKey: `${limiter}:${auth.tokenId}` }
      );
    }
    retryAfterSec = Math.max(retryAfterSec ?? 0, result.retryAfterSec);
  }
  return retryAfterSec;
}
