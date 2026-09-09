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
 * then counts `events` (assumed pre-filtered by the caller to actuals, i.e.
 * ticketStatus PURCHASED and eventStatus null — see app/recap/page.tsx)
 * whose eventDate falls within that half-open UTC interval.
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

/**
 * Ranks venues (visited more than once) by event count, descending, keeping
 * the top `limit` — plus any venues tied with the `limit`-th place count, so
 * ties at the cutoff are never split (e.g. counts 5,4,3,3,3,3,2 with limit=5
 * returns all six 3+). Ties are broken by venue name, ascending. `rank` is a
 * dense rank (equal counts share a rank; the next distinct count follows
 * immediately, e.g. counts 5,5,4,4,3 → ranks 1,1,2,2,3).
 */
export function buildTopVenues(
  events: Pick<Event, "venue">[],
  limit = 5
): { venue: string; count: number; rank: number }[] {
  const counts = new Map<string, number>();
  for (const e of events) counts.set(e.venue, (counts.get(e.venue) ?? 0) + 1);

  const sorted = Array.from(counts.entries())
    .map(([venue, count]) => ({ venue, count }))
    .filter((v) => v.count > 1)
    .sort((a, b) => b.count - a.count || a.venue.localeCompare(b.venue, "ja"));

  const limited = sorted.length <= limit ? sorted : sorted.filter((v) => v.count >= sorted[limit - 1].count);

  let rank = 0;
  let prevCount: number | null = null;
  return limited.map((v) => {
    if (v.count !== prevCount) {
      rank += 1;
      prevCount = v.count;
    }
    return { ...v, rank };
  });
}

// --- Image export layout ---------------------------------------------------
// Row/section heights are fixed constants (not measured from the live DOM),
// so the pagination math below and the actual export template always agree
// by construction — see recap-export-pages.tsx, which must apply these same
// constants as explicit inline heights.

export const EXPORT_PAGE_WIDTH = 1080;
export const EXPORT_PAGE_MIN_HEIGHT = 1920; // default/minimum; grows to fit content
export const EXPORT_PAGE_PADDING = 64;

// Event-list pages (2nd-4th image).
export const EXPORT_ROW_HEIGHT = 128; // date + title + venue, one row, border included
export const EXPORT_LIST_HEADER_HEIGHT = 180; // period text + page indicator
export const EXPORT_MAX_EVENT_PAGES = 3; // 1st image is the summary; up to 3 more for events
const EXPORT_IDEAL_ROWS_PER_PAGE = Math.floor(
  (EXPORT_PAGE_MIN_HEIGHT - EXPORT_PAGE_PADDING * 2 - EXPORT_LIST_HEADER_HEIGHT) / EXPORT_ROW_HEIGHT
);

/**
 * Splits events across at most EXPORT_MAX_EVENT_PAGES pages, evenly, with no
 * truncation — every event is always included. When there are more events
 * than comfortably fit at the default page height, each page grows taller
 * (see eventsPageHeight) rather than adding a 4th+ event page.
 */
export function paginateEventsForExport<T>(events: T[]): T[][] {
  if (events.length === 0) return [];
  const pageCount = Math.min(
    EXPORT_MAX_EVENT_PAGES,
    Math.max(1, Math.ceil(events.length / EXPORT_IDEAL_ROWS_PER_PAGE))
  );
  const rowsPerPage = Math.ceil(events.length / pageCount);
  const pages: T[][] = [];
  for (let i = 0; i < events.length; i += rowsPerPage) {
    pages.push(events.slice(i, i + rowsPerPage));
  }
  return pages;
}

export function eventsPageHeight(rowCount: number): number {
  return Math.max(
    EXPORT_PAGE_MIN_HEIGHT,
    EXPORT_PAGE_PADDING * 2 + EXPORT_LIST_HEADER_HEIGHT + rowCount * EXPORT_ROW_HEIGHT
  );
}

// Summary page (1st image). Every gap between blocks is its own named
// constant (applied via inline style, not a Tailwind margin class) so the
// height formula below can never drift from what's actually rendered.
export const EXPORT_SUMMARY_HEADER_HEIGHT = 420; // brand mark + period + hero total count
export const EXPORT_CHIPS_TOP_MARGIN = 40; // gap before the monthly-count chip grid
export const EXPORT_CHIP_ROW_HEIGHT = 140; // one row of monthly-count chips (row gap included)
export const EXPORT_CHIPS_PER_ROW = 4;
export const EXPORT_VENUE_SECTION_TOP_MARGIN = 96; // gap before "よく行く会場"
export const EXPORT_VENUE_SECTION_HEADER_HEIGHT = 80; // "よく行く会場" title
export const EXPORT_VENUE_LIST_TOP_MARGIN = 16; // gap between the title and the first venue row
export const EXPORT_VENUE_ROW_HEIGHT = 96;

export function summaryPageHeight(monthCount: number, venueCount: number): number {
  const chipRows = Math.ceil(monthCount / EXPORT_CHIPS_PER_ROW);
  const chipsBlockHeight = EXPORT_CHIPS_TOP_MARGIN + chipRows * EXPORT_CHIP_ROW_HEIGHT;
  const venueBlockHeight =
    venueCount > 0
      ? EXPORT_VENUE_SECTION_TOP_MARGIN +
        EXPORT_VENUE_SECTION_HEADER_HEIGHT +
        EXPORT_VENUE_LIST_TOP_MARGIN +
        venueCount * EXPORT_VENUE_ROW_HEIGHT
      : 0;
  const content = EXPORT_SUMMARY_HEADER_HEIGHT + chipsBlockHeight + venueBlockHeight + EXPORT_PAGE_PADDING * 2;
  return Math.max(EXPORT_PAGE_MIN_HEIGHT, content);
}
