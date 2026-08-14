import { describe, it, expect } from "vitest";

import {
  buildMonthlyCounts,
  buildTopVenues,
  EXPORT_MAX_EVENT_PAGES,
  eventsPageHeight,
  getDefaultRecapRange,
  monthEndExclusiveUtc,
  monthLabel,
  monthStartUtc,
  paginateEventsForExport,
  summaryPageHeight,
} from "./recap";

describe("getDefaultRecapRange", () => {
  it("returns the previous completed quarter for a mid-quarter date", () => {
    // 2026-08-14 is in Q3 (Jul-Sep) -> previous completed quarter is Q2 (Apr-Jun).
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 7, 14)));
    expect(range).toEqual({ from: { year: 2026, month: 4 }, to: { year: 2026, month: 6 } });
  });

  it("returns the previous quarter right at a quarter-start boundary", () => {
    // April 1 starts Q2 -> previous completed quarter is Q1 (Jan-Mar) of the same year.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 3, 1)));
    expect(range).toEqual({ from: { year: 2026, month: 1 }, to: { year: 2026, month: 3 } });
  });

  it("rolls back to the prior year when today is in Q1", () => {
    // January is in Q1 -> previous completed quarter is Oct-Dec of the prior year.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 0, 15)));
    expect(range).toEqual({ from: { year: 2025, month: 10 }, to: { year: 2025, month: 12 } });
  });

  it("handles the Q4-start boundary without a year rollover", () => {
    // October 1 starts Q4 -> previous completed quarter is Jul-Sep of the same year.
    const range = getDefaultRecapRange(new Date(Date.UTC(2026, 9, 1)));
    expect(range).toEqual({ from: { year: 2026, month: 7 }, to: { year: 2026, month: 9 } });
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
  it("returns an empty array for no events", () => {
    expect(paginateEventsForExport([])).toEqual([]);
  });

  it("fits a small number of events onto a single page", () => {
    const events = Array.from({ length: 5 }, (_, i) => i);
    const pages = paginateEventsForExport(events);
    expect(pages).toEqual([[0, 1, 2, 3, 4]]);
  });

  it("splits a large number of events across at most EXPORT_MAX_EVENT_PAGES pages with no truncation", () => {
    const events = Array.from({ length: 40 }, (_, i) => i);
    const pages = paginateEventsForExport(events);
    expect(pages.length).toBeLessThanOrEqual(EXPORT_MAX_EVENT_PAGES);
    expect(pages.flat()).toEqual(events);
  });
});

describe("eventsPageHeight", () => {
  it("never goes below the page minimum height", () => {
    expect(eventsPageHeight(0)).toBe(1920);
  });

  it("grows with row count past the minimum", () => {
    expect(eventsPageHeight(20)).toBe(2868);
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
