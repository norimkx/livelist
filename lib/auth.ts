// Uses the Web Crypto API (not node:crypto) so this file can run in both
// the Edge middleware runtime and normal server code without a build split.

export const SESSION_COOKIE_NAME = "livelist_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Shared cookie flags for the session cookie and short-lived ceremony cookies alike. */
export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return secret;
}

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

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

function base64UrlEncode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const base64 = padded.padEnd(padded.length + ((4 - (padded.length % 4)) % 4), "=");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Generic signed, self-expiring payload used for the session cookie and for
 * short-lived cookies (WebAuthn ceremony challenges, recovery sessions) that
 * need the same tamper-proof, DB-free verification in Edge middleware.
 */
export async function signPayload(
  payload: Record<string, unknown>,
  maxAgeSeconds: number
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + maxAgeSeconds;
  const payloadB64 = base64UrlEncode(JSON.stringify({ ...payload, exp }));
  const sig = await hmacSha256Hex(getSessionSecret(), payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verifyPayload<T extends Record<string, unknown>>(
  token: string | undefined | null
): Promise<T | null> {
  if (!token) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;

  let secret: string;
  try {
    secret = getSessionSecret();
  } catch {
    return null;
  }

  const expectedSig = await hmacSha256Hex(secret, payloadB64);
  if (!timingSafeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64)) as T & { exp?: number };
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function createSessionToken(
  userId: string,
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS
): Promise<string> {
  return signPayload({ uid: userId }, maxAgeSeconds);
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ userId: string } | null> {
  const payload = await verifyPayload<{ uid: string }>(token);
  if (!payload?.uid) return null;
  return { userId: payload.uid };
}
