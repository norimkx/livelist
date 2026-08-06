// Uses the Web Crypto API (not node:crypto) so this file can run in both
// the Edge middleware runtime and normal server code without a build split.

export const SESSION_COOKIE_NAME = "livelist_session";

const SESSION_MESSAGE = "livelist-authenticated";

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toHex(signature);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * The cookie value that proves a visitor supplied the current APP_PASSWORD,
 * without storing the password itself. Deterministic, so no session store is
 * needed — and rotating APP_PASSWORD automatically invalidates old cookies.
 */
export async function createSessionToken(): Promise<string | null> {
  const secret = process.env.APP_PASSWORD;
  if (!secret) return null;
  return hmacSha256Hex(secret, SESSION_MESSAGE);
}

export async function isValidSessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const expected = await createSessionToken();
  if (!expected) return false;
  return timingSafeEqual(token, expected);
}

export function isValidPassword(input: string): boolean {
  const secret = process.env.APP_PASSWORD;
  if (!secret) return false;
  return timingSafeEqual(input, secret);
}
