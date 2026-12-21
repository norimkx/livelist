import { describe, it, expect } from "vitest";

import {
  buildMonthlyCounts,
  buildTopVenues,
  EXPORT_MAX_EVENT_PAGES,
  EXPORT_ROW_HEIGHT,
  EXPORT_ROWS_AREA_HEIGHT,
  eventsPageHeight,
  getDefaultRecapRange,
  monthEndExclusiveUtc,
  monthLabel,
  monthStartUtc,
  paginateEventsForExport,
  recapSharePeriodLabel,
  recapShareText,
  summaryPageHeight,
  xPostIntentUrl,
} from "./recap";

describe("getDefaultRecapRange", () => {
  it("returns a 3-month window ending at the current month for a mid-month date", () => {
    // 2026-08-14 -> Jun-Aug 2026.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 7, 14)));
    expect(range).toEqual({ from: { year: 2026, month: 6 }, to: { year: 2026, month: 8 } });
  });

  it("does not cross a year boundary when the current month is March or later", () => {
    // 2026-03-01 -> Jan-Mar 2026 (no rollover).
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 2, 1)));
    expect(range).toEqual({ from: { year: 2026, month: 1 }, to: { year: 2026, month: 3 } });
  });

  it("rolls the from-year back when today is in January", () => {
    // 2026-01-15 -> Nov 2025-Jan 2026.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 0, 15)));
    expect(range).toEqual({ from: { year: 2025, month: 11 }, to: { year: 2026, month: 1 } });
  });

  it("rolls the from-year back when today is in February", () => {
    // 2026-02-01 -> Dec 2025-Feb 2026.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 1, 1)));
    expect(range).toEqual({ from: { year: 2025, month: 12 }, to: { year: 2026, month: 2 } });
  });
});

describe("monthStartUtc / monthEndExclusiveUtc", () => {
  it("computes an inclusive month start", () => {
    expect(monthStartUtc({ year: 2026, month: 1 }).toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("rolls December's exclusive end into the next January", () => {
    expect(monthEndExclusiveUtc({ year: 2026, month: 12 }).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("monthLabel", () => {
  it("formats as year/month", () => {
    expect(monthLabel({ year: 2026, month: 8 })).toBe("2026/8");
  });
});

describe("buildMonthlyCounts", () => {
  const range = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 3 } };

  it("zero-seeds every month in range when there are no events", () => {
    expect(buildMonthlyCounts([], range)).toEqual([
      { month: "2026/1", count: 0 },
      { month: "2026/2", count: 0 },
      { month: "2026/3", count: 0 },
    ]);
  });

  it("excludes events outside the range", () => {
    const events = [{ eventDate: new Date(Date.UTC(2025, 11, 31)) }];
    expect(buildMonthlyCounts(events, range)).toEqual([
      { month: "2026/1", count: 0 },
      { month: "2026/2", count: 0 },
      { month: "2026/3", count: 0 },
    ]);
  });

  it("includes an event exactly at rangeStart and excludes one at the exclusive end", () => {
    const events = [
      { eventDate: monthStartUtc({ year: 2026, month: 1 }) }, // included (Jan 1)
      { eventDate: monthEndExclusiveUtc({ year: 2026, month: 3 }) }, // excluded (Apr 1)
    ];
    expect(buildMonthlyCounts(events, range)).toEqual([
      { month: "2026/1", count: 1 },
      { month: "2026/2", count: 0 },
      { month: "2026/3", count: 0 },
    ]);
  });
});

describe("buildTopVenues", () => {
  function eventsFor(counts: Record<string, number>) {
    return Object.entries(counts).flatMap(([venue, count]) => Array.from({ length: count }, () => ({ venue })));
  }

  it("excludes venues visited only once", () => {
    const events = eventsFor({ A: 2, B: 1 });
    const result = buildTopVenues(events, 5);
    expect(result.map((v) => v.venue)).toEqual(["A"]);
  });

  it("keeps every venue tied at the cutoff count (tie-inclusive)", () => {
    const events = eventsFor({ A: 5, B: 4, C: 3, D: 3, E: 3, F: 3, G: 2 });
    const result = buildTopVenues(events, 5);
    expect(result.map((v) => v.venue)).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("assigns dense ranks (equal counts share a rank)", () => {
    const events = eventsFor({ A: 5, B: 5, C: 4, D: 4, E: 3 });
    const result = buildTopVenues(events, 5);
    expect(result).toEqual([
      { venue: "A", count: 5, rank: 1 },
      { venue: "B", count: 5, rank: 1 },
      { venue: "C", count: 4, rank: 2 },
      { venue: "D", count: 4, rank: 2 },
      { venue: "E", count: 3, rank: 3 },
    ]);
  });
});

describe("paginateEventsForExport", () => {
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("returns an empty array for no events", () => {
    expect(paginateEventsForExport([], [])).toEqual([]);
  });

  it("fits a small number of events onto a single page", () => {
    const events = range(5);
    const pages = paginateEventsForExport(events, events.map(() => EXPORT_ROW_HEIGHT));
    expect(pages).toEqual([[0, 1, 2, 3, 4]]);
  });

  it("fills pages up to the default page height", () => {
    // 1612px row area / 128px rows = 12 rows per page -> 40 rows need 4 pages.
    const events = range(40);
    const pages = paginateEventsForExport(events, events.map(() => EXPORT_ROW_HEIGHT));
    expect(pages.map((p) => p.length)).toEqual([12, 12, 12, 4]);
    expect(pages.flat()).toEqual(events);
  });

  it("allows up to 20 images in total (summary + 19 event pages)", () => {
    expect(EXPORT_MAX_EVENT_PAGES).toBe(19);
    // 19 full pages fit without growing.
    const events = range(12 * 19);
    const pages = paginateEventsForExport(events, events.map(() => EXPORT_ROW_HEIGHT));
    expect(pages).toHaveLength(19);
    expect(pages.every((p) => p.length === 12)).toBe(true);
  });

  it("grows pages instead of exceeding the page limit, with no truncation", () => {
    const events = range(300);
    const heights = events.map(() => EXPORT_ROW_HEIGHT);
    const pages = paginateEventsForExport(events, heights);
    expect(pages.length).toBeLessThanOrEqual(EXPORT_MAX_EVENT_PAGES);
    expect(pages.flat()).toEqual(events);
    expect(Math.max(...pages.map((p) => p.length))).toBeGreaterThan(12);
  });

  it("packs variable-height (wrapped) rows without exceeding the row area", () => {
    const events = range(30);
    const heights = events.map((i) => (i % 3 === 0 ? 216 : EXPORT_ROW_HEIGHT));
    const pages = paginateEventsForExport(events, heights);
    expect(pages.flat()).toEqual(events);
    for (const page of pages) {
      expect(sum(page.map((i) => heights[i]))).toBeLessThanOrEqual(EXPORT_ROWS_AREA_HEIGHT);
    }
  });

  it("puts a row taller than the row area on its own page rather than dropping it", () => {
    const events = range(3);
    const pages = paginateEventsForExport(events, [EXPORT_ROW_HEIGHT, EXPORT_ROWS_AREA_HEIGHT + 100, EXPORT_ROW_HEIGHT]);
    expect(pages).toEqual([[0], [1], [2]]);
  });

  it("rejects mismatched heights", () => {
    expect(() => paginateEventsForExport([0, 1], [EXPORT_ROW_HEIGHT])).toThrow();
  });
});

describe("eventsPageHeight", () => {
  it("never goes below the page minimum height", () => {
    expect(eventsPageHeight(0)).toBe(1920);
  });

  it("grows with content height past the minimum", () => {
    expect(eventsPageHeight(20 * EXPORT_ROW_HEIGHT)).toBe(2868);
  });

  it("rounds fractional measured heights up", () => {
    expect(eventsPageHeight(2000.4)).toBe(64 * 2 + 180 + 2001);
  });
});

describe("summaryPageHeight", () => {
  it("stays at the minimum for small content", () => {
    expect(summaryPageHeight(3, 0)).toBe(1920);
  });

  it("grows past the minimum for larger content", () => {
    expect(summaryPageHeight(24, 10)).toBe(2580);
  });
});

describe("recapSharePeriodLabel", () => {
  it("shows only the year for January through December of the same year", () => {
    expect(recapSharePeriodLabel({ from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } })).toBe("2026年");
  });

  it("shows a single month when start and end are the same month", () => {
    expect(recapSharePeriodLabel({ from: { year: 2026, month: 5 }, to: { year: 2026, month: 5 } })).toBe("2026年5月");
  });

  it("shows a from-to range otherwise", () => {
    expect(recapSharePeriodLabel({ from: { year: 2026, month: 3 }, to: { year: 2026, month: 8 } })).toBe(
      "2026年3月から2026年8月"
    );
    expect(recapSharePeriodLabel({ from: { year: 2025, month: 11 }, to: { year: 2026, month: 2 } })).toBe(
      "2025年11月から2026年2月"
    );
    // January..December spanning different years is not a single calendar year.
    expect(recapSharePeriodLabel({ from: { year: 2025, month: 1 }, to: { year: 2026, month: 12 } })).toBe(
      "2025年1月から2026年12月"
    );
    // Same month in different years is not a single month.
    expect(recapSharePeriodLabel({ from: { year: 2025, month: 5 }, to: { year: 2026, month: 5 } })).toBe(
      "2025年5月から2026年5月"
    );
  });
});

describe("recapShareText", () => {
  it("combines the period label and the total count", () => {
    expect(recapShareText({ from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } }, 42)).toBe(
      "2026年は42件のイベントに参加しました"
    );
  });
});

describe("xPostIntentUrl", () => {
  it("builds an x.com post intent with the text URL-encoded", () => {
    const url = xPostIntentUrl("2026年は3件 & #tag");
    expect(url.startsWith("https://x.com/intent/post?text=")).toBe(true);
    expect(new URL(url).searchParams.get("text")).toBe("2026年は3件 & #tag");
  });
});
