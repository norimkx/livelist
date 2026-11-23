import crypto from "node:crypto";

/**
 * Bearer tokens for the AI-facing API (/api/v1/*, /api/mcp). Format is
 * `ll_` + 32 random bytes in base64url. Only the SHA-256 hash is persisted
 * (ApiToken.tokenHash, unique-indexed so lookup is by hash — no plaintext
 * comparison, hence no timing-safe compare needed).
 */
export const API_TOKEN_PREFIX = "ll_";
const RANDOM_BYTES = 32;
// Visible part kept in ApiToken.prefix so the settings page can tell tokens
// apart: "ll_" + 6 chars.
const DISPLAY_PREFIX_LENGTH = API_TOKEN_PREFIX.length + 6;

export function generateApiToken(): { token: string; tokenHash: string; prefix: string } {
  const token = API_TOKEN_PREFIX + crypto.randomBytes(RANDOM_BYTES).toString("base64url");
  return { token, tokenHash: hashApiToken(token), prefix: token.slice(0, DISPLAY_PREFIX_LENGTH) };
}

export function hashApiToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Extracts the token from an `Authorization: Bearer <token>` header, or null. */
export function parseBearerToken(header: string | null | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!match) return null;
  const token = match[1];
  return token.startsWith(API_TOKEN_PREFIX) ? token : null;
}
