import { prisma } from "@/lib/prisma";
import { buildIcsCalendar } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  // Strip a trailing ".ics" if the calendar app appended one to the URL.
  const token = (await params).token.replace(/\.ics$/, "");

  const user = await prisma.user.findUnique({
    where: { calendarFeedToken: token },
    select: { id: true },
  });
  if (!user) {
    return new Response("Not found", { status: 404 });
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
