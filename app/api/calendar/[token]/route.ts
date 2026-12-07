import { prisma } from "@/lib/prisma";
import { buildIcsCalendar } from "@/lib/ics";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { rateLimiters } from "@/lib/rate-limit-policies";
import { fingerprint, logSecurityEvent } from "@/lib/security-log";

export const dynamic = "force-dynamic";

function tooManyRequests(retryAfterSec: number): Response {
  return new Response("Too Many Requests", {
    status: 429,
    headers: { "Retry-After": String(retryAfterSec), "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  // Strip a trailing ".ics" if the calendar app appended one to the URL.
  const token = (await params).token.replace(/\.ics$/, "");

  // The token is the only credential here, so an IP that keeps presenting
  // unknown ones is cut off before the DB lookup.
  const ip = clientIpFromHeaders(request.headers);
  const blocked = rateLimiters.calendarFailureByIp.isBlocked(ip);
  if (blocked.blocked) return tooManyRequests(blocked.retryAfterSec);

  const user = await prisma.user.findUnique({
    where: { calendarFeedToken: token },
    select: { id: true },
  });
  if (!user) {
    logSecurityEvent("calendar_token_invalid", { ip, token: fingerprint(token) });
    if (rateLimiters.calendarFailureByIp.recordFailure(ip).nowBlocked) {
      logSecurityEvent("rate_limited", { limiter: "calendarFailureByIp", ip }, { notify: true, notifyKey: ip });
    }
    return new Response("Not found", { status: 404 });
  }

  const quota = rateLimiters.calendarFeedByUser.consume(user.id);
  if (!quota.allowed) {
    if (quota.crossed) logSecurityEvent("rate_limited", { limiter: "calendarFeedByUser", ip, userId: user.id });
    return tooManyRequests(quota.retryAfterSec);
  }

  const events = await prisma.event.findMany({
    where: { userId: user.id },
    orderBy: { eventDate: "asc" },
  });

  try {
    const calendar = buildIcsCalendar(events, { appOrigin: process.env.WEBAUTHN_ORIGIN });
    return new Response(calendar, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="livelist.ics"',
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response("Failed to generate calendar", { status: 500 });
  }
}
