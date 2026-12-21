import type { Event } from "@prisma/client";

import { toJstMidnightUtc } from "@/lib/format";

export type YearMonth = { year: number; month: number }; // month: 1-12
export type RecapRange = { from: YearMonth; to: YearMonth };

/**
 * Default range = a rolling 3-month window ending at the current month,
 * relative to JST "today" (2 months ago through this month, inclusive).
 */
export function getDefaultRecapRange(today: Date = toJstMidnightUtc(new Date())): RecapRange {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const to: YearMonth = { year: y, month: m };

  let fromMonth = m - 2;
  let fromYear = y;
  if (fromMonth <= 0) {
    fromMonth += 12;
    fromYear -= 1;
  }

  return { from: { year: fromYear, month: fromMonth }, to };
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

/** Period label for the share message: "2026年" / "2026年5月" / "2025年11月から2026年2月". */
export function recapSharePeriodLabel({ from, to }: RecapRange): string {
  if (from.year === to.year && from.month === 1 && to.month === 12) return `${from.year}年`;
  if (from.year === to.year && from.month === to.month) return `${from.year}年${from.month}月`;
  return `${from.year}年${from.month}月から${to.year}年${to.month}月`;
}

export function recapShareText(range: RecapRange, totalCount: number): string {
  return `${recapSharePeriodLabel(range)}は${totalCount}件のイベントに参加しました`;
}

/** X's web intent: opens the post composer pre-filled with `text` (text only — it can't carry images). */
export function xPostIntentUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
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
// Summary-page section heights are fixed constants (not measured from the
// live DOM), so summaryPageHeight and the actual export template always agree
// by construction — see recap-export-pages.tsx, which must apply these same
// constants as explicit inline heights. Event-list rows are the exception:
// they wrap long text, so their heights are measured (see below).

export const EXPORT_PAGE_WIDTH = 1080;
export const EXPORT_PAGE_MIN_HEIGHT = 1920; // default/minimum; grows to fit content
export const EXPORT_PAGE_PADDING = 64;

// Event-list pages (2nd image onward).
// Rows have a minimum height but wrap long titles/venues instead of truncating
// them, so a row's real height is only known after rendering. The export
// dialog measures every row off-screen first and passes those heights to
// paginateEventsForExport — row heights are measured, not assumed.
export const EXPORT_ROW_HEIGHT = 128; // minimum row height (single-line title + venue), border included
export const EXPORT_LIST_HEADER_HEIGHT = 180; // period text + page indicator
export const EXPORT_MAX_IMAGES = 20; // X allows up to 20 images per post
export const EXPORT_MAX_EVENT_PAGES = EXPORT_MAX_IMAGES - 1; // 1st image is the summary
// Row area available on a page at the default (minimum) page height.
export const EXPORT_ROWS_AREA_HEIGHT =
  EXPORT_PAGE_MIN_HEIGHT - EXPORT_PAGE_PADDING * 2 - EXPORT_LIST_HEADER_HEIGHT;

/** Greedily packs rows in order into pages of at most `capacity` px each. */
function packRows(rowHeights: number[], capacity: number): number[] {
  // Returns the start index of each page.
  const starts: number[] = [];
  let used = 0;
  rowHeights.forEach((h, i) => {
    if (starts.length === 0 || (used > 0 && used + h > capacity)) {
      starts.push(i);
      used = 0;
    }
    used += h;
  });
  return starts;
}

/**
 * Splits events across at most EXPORT_MAX_EVENT_PAGES pages using their
 * measured row heights (`rowHeights[i]` belongs to `events[i]`), keeping order
 * and never truncating — every event is always included, and a row is never
 * split across pages. Pages are filled up to the default page height; when
 * that would need more than EXPORT_MAX_EVENT_PAGES pages, the per-page
 * capacity is raised to the smallest value that fits within the limit, so
 * each page grows taller (see eventsPageHeight) instead.
 */
export function paginateEventsForExport<T>(events: T[], rowHeights: number[]): T[][] {
  if (events.length === 0) return [];
  if (rowHeights.length !== events.length) {
    throw new Error("rowHeights must have the same length as events");
  }

  let starts = packRows(rowHeights, EXPORT_ROWS_AREA_HEIGHT);
  if (starts.length > EXPORT_MAX_EVENT_PAGES) {
    let lo = EXPORT_ROWS_AREA_HEIGHT;
    let hi = Math.ceil(rowHeights.reduce((sum, h) => sum + h, 0));
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (packRows(rowHeights, mid).length <= EXPORT_MAX_EVENT_PAGES) hi = mid;
      else lo = mid + 1;
    }
    starts = packRows(rowHeights, lo);
  }

  return starts.map((start, i) => events.slice(start, starts[i + 1] ?? events.length));
}

/** Page height for an event-list page whose rows total `rowsContentHeight` px. */
export function eventsPageHeight(rowsContentHeight: number): number {
  return Math.max(
    EXPORT_PAGE_MIN_HEIGHT,
    EXPORT_PAGE_PADDING * 2 + EXPORT_LIST_HEADER_HEIGHT + Math.ceil(rowsContentHeight)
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
