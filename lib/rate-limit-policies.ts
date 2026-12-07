import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit";

/**
 * Every rate limit in the app, in one place so the numbers are easy to tune.
 * Process-local (see lib/rate-limit.ts) — assumes a single replica.
 *
 * Only unauthenticated / credential-checking entry points are limited. The
 * logged-in UI isn't: it's behind a valid session already, and its many
 * Server Actions make false positives costlier than the risk.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const rateLimiters = {
  /** WebAuthn challenge issuance (login/register/recovery-register options), per IP. Each call may hit the DB. */
  challengeByIp: createRateLimiter({ limit: 30, windowMs: MINUTE }),
  /** Failed passkey login/registration verifications, per IP. */
  authFailureByIp: createRateLimiter({ limit: 20, windowMs: 10 * MINUTE }),
  /** Failed recovery-code checks, per IP. Strictest: it's the only password-like secret. */
  recoveryFailureByIp: createRateLimiter({ limit: 5, windowMs: 15 * MINUTE }),
  /** Failed recovery-code checks, per (lowercased) username — a targeted attack spread over many IPs. */
  recoveryFailureByUsername: createRateLimiter({ limit: 10, windowMs: HOUR }),
  /** Unknown calendar-feed tokens, per IP. */
  calendarFailureByIp: createRateLimiter({ limit: 20, windowMs: 10 * MINUTE }),
  /** Feed fetches per user. Calendar apps poll every few minutes to hourly, so 120/h leaves ample room for several devices. */
  calendarFeedByUser: createRateLimiter({ limit: 120, windowMs: HOUR }),
  /** Unknown API tokens on /api/v1 and /api/mcp, per IP. */
  apiAuthFailureByIp: createRateLimiter({ limit: 20, windowMs: 10 * MINUTE }),
  /**
   * Requests per API token (MCP batches count each message). Generous enough
   * for an AI agent bulk-creating/updating hundreds of events, while a
   * runaway loop is still capped by the hourly limit.
   */
  apiByTokenPerMinute: createRateLimiter({ limit: 300, windowMs: MINUTE }),
  apiByTokenPerHour: createRateLimiter({ limit: 5000, windowMs: HOUR }),
} satisfies Record<string, RateLimiter>;

export function resetRateLimitsForTests(): void {
  for (const limiter of Object.values(rateLimiters)) limiter.clear();
}

/** User-facing message for a Server Action rejected by a rate limit. */
export function tooManyAttemptsMessage(retryAfterSec: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `試行回数が多すぎます。${minutes}分ほど待ってから、もう一度お試しください。`;
}
