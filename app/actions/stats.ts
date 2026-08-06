"use server";

import { prisma } from "@/lib/prisma";

export type DashboardStats = {
  totalCount: number;
  yearCount: number;
  pendingTicketCount: number;
  uniqueVenueCount: number;
  monthlyCounts: { month: string; count: number }[];
  topVenues: { venue: string; count: number }[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const now = new Date();
  const currentYear = now.getFullYear();
  const yearStart = new Date(Date.UTC(currentYear, 0, 1));
  const yearEnd = new Date(Date.UTC(currentYear + 1, 0, 1));

  const [totalCount, yearCount, pendingTicketCount, allEvents] = await Promise.all([
    prisma.event.count(),
    prisma.event.count({ where: { eventDate: { gte: yearStart, lt: yearEnd } } }),
    prisma.event.count({ where: { ticketStatus: { in: ["NOT_PURCHASED", "APPLIED"] } } }),
    prisma.event.findMany({ select: { eventDate: true, venue: true } }),
  ]);

  const uniqueVenueCount = new Set(allEvents.map((e) => e.venue)).size;

  const monthBuckets = new Map<string, number>();
  for (let m = 0; m < 12; m++) {
    const key = `${currentYear}-${String(m + 1).padStart(2, "0")}`;
    monthBuckets.set(key, 0);
  }
  for (const e of allEvents) {
    const d = e.eventDate;
    if (d.getUTCFullYear() !== currentYear) continue;
    const key = `${currentYear}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    monthBuckets.set(key, (monthBuckets.get(key) ?? 0) + 1);
  }
  const monthlyCounts = Array.from(monthBuckets.entries()).map(([month, count]) => ({
    month: `${Number(month.split("-")[1])}月`,
    count,
  }));

  const venueCounts = new Map<string, number>();
  for (const e of allEvents) {
    venueCounts.set(e.venue, (venueCounts.get(e.venue) ?? 0) + 1);
  }
  const topVenues = Array.from(venueCounts.entries())
    .map(([venue, count]) => ({ venue, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalCount,
    yearCount,
    pendingTicketCount,
    uniqueVenueCount,
    monthlyCounts,
    topVenues,
  };
}
