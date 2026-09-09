"use server";

import type { Event, Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { parseCompanions, toJstMidnightUtc, unsettledAmount } from "@/lib/format";
import { PENDING_TICKET_STATUSES, SETTLEABLE_TICKET_STATUSES } from "@/lib/constants";
import { emptyMonthlyStatusCounts, type MonthlyStatusCounts } from "@/lib/monthly-status";

export type { MonthlyStatusCounts } from "@/lib/monthly-status";

const UPCOMING_WINDOW_DAYS = 7;
const UPCOMING_MIN_COUNT = 3;

// "Still counts as a real plan" condition for the 予定系 KPIs below: eventStatus
// is unset, or NOT_ATTENDED (the event still happens/happened). Written as an
// explicit OR — not `notIn` — because Prisma's `notIn` on a nullable column
// also excludes NULL rows (SQL three-valued logic), which would wrongly drop
// ordinary (eventStatus === null) events. Equivalent to "not one of
// CANCELLED_EVENT_STATUSES" (lib/constants.ts).
const NOT_CANCELLED_OR: Prisma.EventWhereInput[] = [{ eventStatus: null }, { eventStatus: "NOT_ATTENDED" }];

export type YearlyMonthlyStatusCounts = { year: number; data: MonthlyStatusCounts[] };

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
  unsettledAmount: number;
  monthlyStatusCountsByYear: YearlyMonthlyStatusCounts[];
  upcomingEvents: Event[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const userId = await requireUserId();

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
      where: { userId, ticketStatus: "PURCHASED", eventDate: { lt: today }, eventStatus: null },
    }),
    prisma.event.count({
      where: {
        userId,
        ticketStatus: "PURCHASED",
        eventDate: { gte: yearStart, lt: yearEnd },
        eventStatus: null,
      },
    }),
    prisma.event.count({
      where: {
        userId,
        ticketStatus: "PURCHASED",
        eventDate: { gte: today, lt: yearEnd },
        OR: NOT_CANCELLED_OR,
      },
    }),
    // Unlike the other "still counts as a real plan" KPIs below, NOT_ATTENDED
    // is deliberately NOT kept here: once the user has decided not to go,
    // there's no purchase action left pending, so it's excluded along with
    // POSTPONED/CANCELLED (eventStatus must be unset entirely).
    prisma.event.count({
      where: { userId, ticketStatus: { in: PENDING_TICKET_STATUSES }, eventStatus: null },
    }),
    prisma.event.count({ where: { userId, eventDate: { gte: today }, OR: NOT_CANCELLED_OR } }),
    prisma.event.count({
      where: { userId, ticketStatus: "PURCHASED", eventDate: { gte: today }, OR: NOT_CANCELLED_OR },
    }),
    prisma.event.findMany({
      where: { userId },
      select: {
        eventDate: true,
        venue: true,
        ticketStatus: true,
        eventStatus: true,
        totalAmount: true,
        ticketCount: true,
        companions: true,
      },
    }),
    prisma.event.findMany({
      where: { userId, eventDate: { gte: today } },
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

  const monthlyStatusByYear = new Map<number, Map<number, MonthlyStatusCounts>>();
  function ensureYear(year: number) {
    let months = monthlyStatusByYear.get(year);
    if (!months) {
      months = new Map<number, MonthlyStatusCounts>();
      for (let m = 1; m <= 12; m++) {
        months.set(m, emptyMonthlyStatusCounts(m));
      }
      monthlyStatusByYear.set(year, months);
    }
    return months;
  }
  ensureYear(currentYear);
  let unsettledTotal = 0;
  for (const e of allEvents) {
    const months = ensureYear(e.eventDate.getUTCFullYear());
    const bucket = months.get(e.eventDate.getUTCMonth() + 1)!;
    if (e.eventStatus) {
      bucket[e.eventStatus] += 1;
    } else {
      bucket[e.ticketStatus] += 1;
    }

    if (SETTLEABLE_TICKET_STATUSES.includes(e.ticketStatus)) {
      unsettledTotal += unsettledAmount(e.totalAmount, e.ticketCount, parseCompanions(e.companions));
    }
  }
  const monthlyStatusCountsByYear: YearlyMonthlyStatusCounts[] = Array.from(monthlyStatusByYear.entries())
    .sort(([a], [b]) => a - b)
    .map(([year, months]) => ({
      year,
      data: Array.from(months.entries())
        .sort(([a], [b]) => a - b)
        .map(([, counts]) => counts),
    }));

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
    unsettledAmount: unsettledTotal,
    monthlyStatusCountsByYear,
    upcomingEvents,
  };
}
