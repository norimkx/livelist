import type { Event } from "@prisma/client";

import { toJstMidnightUtc } from "@/lib/format";

export type YearMonth = { year: number; month: number }; // month: 1-12
export type RecapRange = { from: YearMonth; to: YearMonth };

/**
 * Default range = the most recently completed calendar quarter (Jan-Mar /
 * Apr-Jun / Jul-Sep / Oct-Dec), relative to JST "today" — a recap always
 * looks backward, so the quarter containing today is never selected.
 */
export function getDefaultRecapRange(today: Date = toJstMidnightUtc(new Date())): RecapRange {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const currentQuarterStartMonth = Math.floor((m - 1) / 3) * 3 + 1; // 1, 4, 7, 10

  let toYear = y;
  let toMonth = currentQuarterStartMonth - 1;
  if (toMonth === 0) {
    toMonth = 12;
    toYear = y - 1;
  }

  const crossesYear = toMonth - 2 <= 0;
  const fromMonth = crossesYear ? toMonth + 10 : toMonth - 2;
  const fromYear = crossesYear ? toYear - 1 : toYear;

  return { from: { year: fromYear, month: fromMonth }, to: { year: toYear, month: toMonth } };
}

/** Inclusive UTC month-start boundary for a {year, month}. */
export function monthStartUtc({ year, month }: YearMonth): Date {
  return new Date(Date.UTC(year, month - 1, 1));
}

/** Exclusive UTC upper boundary (start of the month after {year, month}). */
export function monthEndExclusiveUtc({ year, month }: YearMonth): Date {
  return new Date(Date.UTC(year, month, 1));
}

/** Always includes the year so labels stay unambiguous across a year boundary. */
export function monthLabel({ year, month }: YearMonth): string {
  return `${year}/${month}`;
}

function compareYearMonth(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

function nextYearMonth({ year, month }: YearMonth): YearMonth {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

/**
 * Builds zero-seeded monthly buckets for [range.from, range.to] inclusive,
 * then counts `events` (assumed pre-filtered by the caller, e.g. to
 * PURCHASED) whose eventDate falls within that half-open UTC interval.
 */
export function buildMonthlyCounts(
  events: Pick<Event, "eventDate">[],
  range: RecapRange
): { month: string; count: number }[] {
  const buckets = new Map<string, number>();
  for (let cursor = range.from; compareYearMonth(cursor, range.to) <= 0; cursor = nextYearMonth(cursor)) {
    buckets.set(monthLabel(cursor), 0);
  }

  const rangeStart = monthStartUtc(range.from);
  const rangeEndExclusive = monthEndExclusiveUtc(range.to);
  for (const e of events) {
    const d = new Date(e.eventDate);
    if (d < rangeStart || d >= rangeEndExclusive) continue;
    const key = monthLabel({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  return Array.from(buckets.entries()).map(([month, count]) => ({ month, count }));
}
