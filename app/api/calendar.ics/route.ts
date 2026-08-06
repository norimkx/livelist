import { prisma } from "@/lib/prisma";
import { buildIcsCalendar } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET() {
  // Lost lottery entries never happened, so they're excluded from the feed.
  const events = await prisma.event.findMany({
    where: { ticketStatus: { not: "LOST" } },
    orderBy: { eventDate: "asc" },
  });

  try {
    const calendar = buildIcsCalendar(events);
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
