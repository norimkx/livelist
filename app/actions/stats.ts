"use server";

import type { Event } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { toJstMidnightUtc } from "@/lib/format";

const UPCOMING_WINDOW_DAYS = 7;
const UPCOMING_MIN_COUNT = 3;

export type DashboardStats = {
  currentYear: number;
  totalCount: number;
  pastPurchasedCount: number;
  yearCount: number;
  yearUpcomingCount: number;
  pendingTicketCount: number;
  upcomingCount: number;
  upcomingPurchasedCount: number;
  uniqueVenueCount: number;
  monthlyCounts: { month: string; count: number }[];
  topVenues: { venue: string; count: number }[];
  upcomingEvents: Event[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  // "Today" (and thus the past/upcoming split below) is derived in JST
  // regardless of the server process's own timezone, same as eventDate
  // normalization on write.
  const today = toJstMidnightUtc(new Date());
  const currentYear = today.getUTCFullYear();
  const yearStart = new Date(Date.UTC(currentYear, 0, 1));
  const yearEnd = new Date(Date.UTC(currentYear + 1, 0, 1));

  const [
    pastPurchasedCount,
    yearCount,
    yearUpcomingCount,
    pendingTicketCount,
    upcomingCount,
    upcomingPurchasedCount,
    allEvents,
    upcomingEventsAll,
  ] = await Promise.all([
    prisma.event.count({
      where: { ticketStatus: "PURCHASED", eventDate: { lt: today } },
    }),
    prisma.event.count({
      where: { ticketStatus: "PURCHASED", eventDate: { gte: yearStart, lt: yearEnd } },
    }),
    prisma.event.count({
      where: { ticketStatus: "PURCHASED", eventDate: { gte: today, lt: yearEnd } },
    }),
    prisma.event.count({ where: { ticketStatus: { in: ["NOT_PURCHASED", "APPLIED"] } } }),
    prisma.event.count({ where: { eventDate: { gte: today } } }),
    prisma.event.count({ where: { ticketStatus: "PURCHASED", eventDate: { gte: today } } }),
    prisma.event.findMany({ select: { eventDate: true, venue: true } }),
    prisma.event.findMany({
      where: { eventDate: { gte: today } },
      orderBy: [{ eventDate: "asc" }, { startTime: "asc" }],
    }),
  ]);

  const totalCount = allEvents.length;
  const uniqueVenueCount = new Set(allEvents.map((e) => e.venue)).size;

  // Show everything happening within the next week, but never fewer than
  // UPCOMING_MIN_COUNT entries so a quiet week doesn't leave the card empty.
  const weekCutoff = new Date(today);
  weekCutoff.setUTCDate(weekCutoff.getUTCDate() + UPCOMING_WINDOW_DAYS);
  const withinWeek = upcomingEventsAll.filter((e) => e.eventDate < weekCutoff);
  const upcomingEvents =
    withinWeek.length >= UPCOMING_MIN_COUNT ? withinWeek : upcomingEventsAll.slice(0, UPCOMING_MIN_COUNT);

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
    currentYear,
    totalCount,
    pastPurchasedCount,
    yearCount,
    yearUpcomingCount,
    pendingTicketCount,
    upcomingCount,
    upcomingPurchasedCount,
    uniqueVenueCount,
    monthlyCounts,
    topVenues,
    upcomingEvents,
  };
}
