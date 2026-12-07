/**
 * Best-effort client IP for rate-limit keys and security logs.
 *
 * Railway's edge proxy sets X-Real-IP to the connecting client's address, so
 * that's preferred. X-Forwarded-For is only a fallback, and its *last* entry
 * is used: earlier entries are whatever the client itself sent and are
 * trivially spoofable, while the last one was appended by the proxy in front
 * of us. Without either header (local dev) everything shares "unknown".
 */
export function clientIpFromHeaders(headers: Pick<Headers, "get">): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").map((s) => s.trim()).filter(Boolean).at(-1);
    if (last) return last;
  }
  return "unknown";
}
