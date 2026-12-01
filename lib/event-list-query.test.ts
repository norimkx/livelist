import { describe, expect, it } from "vitest";

import { ALL_VALUE } from "./event-filters";
import {
  DEFAULT_EVENT_LIST_STATE,
  eventListPath,
  hasActiveEventListFilters,
  resetEventListFilters,
  parseEventListQuery,
  serializeEventListQuery,
  type EventListState,
} from "./event-list-query";

const parse = (qs: string) => parseEventListQuery(new URLSearchParams(qs));

describe("parseEventListQuery", () => {
  it("returns the defaults for an empty query", () => {
    expect(parse("")).toEqual(DEFAULT_EVENT_LIST_STATE);
  });

  // These are the exact hrefs of the dashboard's KPI cards / upcoming-events
  // card (app/page.tsx, components/dashboard/upcoming-events-card.tsx).
  it("keeps the dashboard KPI link params' meaning", () => {
    expect(parse("year=2026&status=PURCHASED&eventStatus=NONE&sort=asc")).toEqual({
      ...DEFAULT_EVENT_LIST_STATE,
      year: "2026",
      ticketStatus: "PURCHASED",
      eventStatus: "NONE",
      sort: "date-asc",
    });
    expect(parse("period=upcoming&eventStatus=NOT_CANCELLED&sort=asc")).toEqual({
      ...DEFAULT_EVENT_LIST_STATE,
      upcomingOnly: true,
      eventStatus: "NOT_CANCELLED",
      sort: "date-asc",
    });
    expect(parse("status=PENDING&eventStatus=NONE&sort=asc")).toEqual({
      ...DEFAULT_EVENT_LIST_STATE,
      ticketStatus: "PENDING",
      eventStatus: "NONE",
      sort: "date-asc",
    });
  });

  it("parses every field", () => {
    expect(
      parse("q=%E3%83%A9%E3%82%A4%E3%83%96&year=2025&month=3&venue=%E6%97%A5%E6%9C%AC%E6%AD%A6%E9%81%93%E9%A4%A8&status=APPLIED&eventStatus=CANCELLED&period=upcoming&sort=asc&view=calendar&cal=2025-03")
    ).toEqual({
      query: "ライブ",
      year: "2025",
      month: "3",
      venue: "日本武道館",
      ticketStatus: "APPLIED",
      eventStatus: "CANCELLED",
      upcomingOnly: true,
      sort: "date-asc",
      view: "calendar",
      calendarMonth: { year: 2025, month: 2 },
    });
  });

  it.each([
    ["year=abc", { year: ALL_VALUE }],
    ["year=20251", { year: ALL_VALUE }],
    ["month=0", { month: ALL_VALUE }],
    ["month=13", { month: ALL_VALUE }],
    ["month=03", { month: "3" }],
    ["status=BOGUS", { ticketStatus: ALL_VALUE }],
    ["eventStatus=BOGUS", { eventStatus: ALL_VALUE }],
    ["period=past", { upcomingOnly: false }],
    ["sort=desc", { sort: "date-desc" }],
    ["view=table", { view: null }],
    ["cal=2025-13", { calendarMonth: null }],
    ["cal=2025-1", { calendarMonth: null }],
    ["venue=", { venue: ALL_VALUE }],
  ])("falls back to the default for %s", (qs, expected) => {
    expect(parse(qs)).toEqual({ ...DEFAULT_EVENT_LIST_STATE, ...expected });
  });
});

describe("serializeEventListQuery", () => {
  it("omits every default value", () => {
    expect(serializeEventListQuery(DEFAULT_EVENT_LIST_STATE)).toBe("");
    expect(eventListPath(DEFAULT_EVENT_LIST_STATE)).toBe("/events");
  });

  it("produces the dashboard KPI params unchanged", () => {
    const state: EventListState = {
      ...DEFAULT_EVENT_LIST_STATE,
      year: "2026",
      ticketStatus: "PURCHASED",
      eventStatus: "NONE",
      sort: "date-asc",
    };
    expect(serializeEventListQuery(state)).toBe("year=2026&status=PURCHASED&eventStatus=NONE&sort=asc");
    expect(
      serializeEventListQuery({ ...DEFAULT_EVENT_LIST_STATE, upcomingOnly: true, sort: "date-asc" })
    ).toBe("period=upcoming&sort=asc");
  });

  it("serializes the calendar month as zero-padded YYYY-MM", () => {
    expect(
      serializeEventListQuery({ ...DEFAULT_EVENT_LIST_STATE, view: "calendar", calendarMonth: { year: 2026, month: 0 } })
    ).toBe("view=calendar&cal=2026-01");
  });

  it("round-trips through parse", () => {
    const state: EventListState = {
      query: "a&b=c ?#",
      year: "2024",
      month: "12",
      venue: "Zepp Haneda (TOKYO)",
      ticketStatus: "PENDING",
      eventStatus: "NOT_ATTENDED",
      upcomingOnly: true,
      sort: "date-asc",
      view: "card",
      calendarMonth: { year: 2024, month: 11 },
    };
    expect(parse(serializeEventListQuery(state))).toEqual(state);
    expect(eventListPath(state).startsWith("/events?")).toBe(true);
  });
});

describe("hasActiveEventListFilters", () => {
  it("is false for the default state", () => {
    expect(hasActiveEventListFilters(DEFAULT_EVENT_LIST_STATE)).toBe(false);
  });

  it.each<Partial<EventListState>>([
    { query: "x" },
    { year: "2025" },
    { month: "3" },
    { venue: "武道館" },
    { ticketStatus: "PURCHASED" },
    { eventStatus: "CANCELLED" },
    { upcomingOnly: true },
  ])("is true when a filter is set: %o", (patch) => {
    expect(hasActiveEventListFilters({ ...DEFAULT_EVENT_LIST_STATE, ...patch })).toBe(true);
  });

  it("ignores sort, view and calendar month", () => {
    expect(
      hasActiveEventListFilters({
        ...DEFAULT_EVENT_LIST_STATE,
        sort: "date-asc",
        view: "calendar",
        calendarMonth: { year: 2025, month: 0 },
      })
    ).toBe(false);
  });
});

describe("resetEventListFilters", () => {
  it("clears the filters but keeps sort, view and calendar month", () => {
    const state: EventListState = {
      query: "x",
      year: "2025",
      month: "3",
      venue: "武道館",
      ticketStatus: "PURCHASED",
      eventStatus: "CANCELLED",
      upcomingOnly: true,
      sort: "date-asc",
      view: "card",
      calendarMonth: { year: 2025, month: 2 },
    };
    const reset = resetEventListFilters(state);
    expect(reset).toEqual({
      ...DEFAULT_EVENT_LIST_STATE,
      sort: "date-asc",
      view: "card",
      calendarMonth: { year: 2025, month: 2 },
    });
    expect(hasActiveEventListFilters(reset)).toBe(false);
    expect(serializeEventListQuery(reset)).toBe("sort=asc&view=card&cal=2025-03");
  });
});
