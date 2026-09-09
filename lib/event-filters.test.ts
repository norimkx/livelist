import { describe, it, expect } from "vitest";
import type { Event, TicketStatus } from "@prisma/client";

import {
  ALL_VALUE,
  NONE_EVENT_STATUS,
  NOT_CANCELLED_EVENT_STATUS,
  PENDING_STATUS,
  compareEvents,
  filterEvents,
  sortEvents,
  type EventFilterState,
} from "./event-filters";

let seq = 0;
function makeEvent(overrides: Partial<Event> = {}): Event {
  seq += 1;
  return {
    id: `evt-${seq}`,
    userId: "user-1",
    title: "テストライブ",
    eventDate: new Date(Date.UTC(2026, 7, 14)),
    openTime: null,
    startTime: null,
    endTime: null,
    isOvernightEnd: false,
    venue: "Zepp Tokyo",
    ticketStatus: "NOT_PURCHASED" as TicketStatus,
    eventStatus: null,
    totalAmount: null,
    ticketCount: null,
    companions: [],
    links: [],
    memo: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

const baseFilters: EventFilterState = {
  query: "",
  year: ALL_VALUE,
  month: ALL_VALUE,
  venue: ALL_VALUE,
  ticketStatus: ALL_VALUE,
  eventStatus: ALL_VALUE,
  upcomingOnly: false,
};

describe("filterEvents", () => {
  it("matches query against title (case-insensitive)", () => {
    const events = [makeEvent({ title: "Rock Festival" }), makeEvent({ title: "Jazz Night" })];
    const result = filterEvents(events, { ...baseFilters, query: "rock" });
    expect(result.map((e) => e.title)).toEqual(["Rock Festival"]);
  });

  it("matches query against venue (case-insensitive)", () => {
    const events = [makeEvent({ venue: "Budokan" }), makeEvent({ venue: "Zepp" })];
    const result = filterEvents(events, { ...baseFilters, query: "budo" });
    expect(result.map((e) => e.venue)).toEqual(["Budokan"]);
  });

  it("filters by year", () => {
    const events = [
      makeEvent({ eventDate: new Date(Date.UTC(2025, 5, 1)) }),
      makeEvent({ eventDate: new Date(Date.UTC(2026, 5, 1)) }),
    ];
    const result = filterEvents(events, { ...baseFilters, year: "2026" });
    expect(result).toHaveLength(1);
    expect(result[0].eventDate.getUTCFullYear()).toBe(2026);
  });

  it("filters by year and month combined", () => {
    const events = [
      makeEvent({ eventDate: new Date(Date.UTC(2026, 0, 15)) }),
      makeEvent({ eventDate: new Date(Date.UTC(2026, 5, 15)) }),
    ];
    const result = filterEvents(events, { ...baseFilters, year: "2026", month: "6" });
    expect(result).toHaveLength(1);
    expect(result[0].eventDate.getUTCMonth()).toBe(5);
  });

  it("filters by exact venue match", () => {
    const events = [makeEvent({ venue: "A Hall" }), makeEvent({ venue: "B Hall" })];
    const result = filterEvents(events, { ...baseFilters, venue: "A Hall" });
    expect(result.map((e) => e.venue)).toEqual(["A Hall"]);
  });

  it("PENDING_STATUS matches only NOT_PURCHASED and APPLIED", () => {
    const events = [
      makeEvent({ ticketStatus: "NOT_PURCHASED" }),
      makeEvent({ ticketStatus: "APPLIED" }),
      makeEvent({ ticketStatus: "PURCHASED" }),
      makeEvent({ ticketStatus: "LOST" }),
    ];
    const result = filterEvents(events, { ...baseFilters, ticketStatus: PENDING_STATUS });
    expect(result.map((e) => e.ticketStatus).sort()).toEqual(["APPLIED", "NOT_PURCHASED"]);
  });

  it("ALL_VALUE passes every ticket status", () => {
    const events = [makeEvent({ ticketStatus: "PURCHASED" }), makeEvent({ ticketStatus: "LOST" })];
    expect(filterEvents(events, { ...baseFilters, ticketStatus: ALL_VALUE })).toHaveLength(2);
  });

  it("matches a specific ticket status exactly", () => {
    const events = [makeEvent({ ticketStatus: "PURCHASED" }), makeEvent({ ticketStatus: "LOST" })];
    const result = filterEvents(events, { ...baseFilters, ticketStatus: "LOST" });
    expect(result.map((e) => e.ticketStatus)).toEqual(["LOST"]);
  });

  it("ALL_VALUE passes every event status", () => {
    const events = [makeEvent({ eventStatus: "CANCELLED" }), makeEvent({ eventStatus: null })];
    expect(filterEvents(events, { ...baseFilters, eventStatus: ALL_VALUE })).toHaveLength(2);
  });

  it("NONE_EVENT_STATUS matches only events with no eventStatus set", () => {
    const events = [
      makeEvent({ eventStatus: null }),
      makeEvent({ eventStatus: "POSTPONED" }),
      makeEvent({ eventStatus: "CANCELLED" }),
      makeEvent({ ticketStatus: "PURCHASED", eventStatus: "NOT_ATTENDED" }),
    ];
    const result = filterEvents(events, { ...baseFilters, eventStatus: NONE_EVENT_STATUS });
    expect(result).toHaveLength(1);
    expect(result[0].eventStatus).toBeNull();
  });

  it("NOT_CANCELLED_EVENT_STATUS excludes POSTPONED/CANCELLED but keeps null and NOT_ATTENDED", () => {
    const events = [
      makeEvent({ eventStatus: null }),
      makeEvent({ eventStatus: "POSTPONED" }),
      makeEvent({ eventStatus: "CANCELLED" }),
      makeEvent({ ticketStatus: "PURCHASED", eventStatus: "NOT_ATTENDED" }),
    ];
    const result = filterEvents(events, { ...baseFilters, eventStatus: NOT_CANCELLED_EVENT_STATUS });
    expect(result).toHaveLength(2);
    expect(result.some((e) => e.eventStatus === null)).toBe(true);
    expect(result.some((e) => e.eventStatus === "NOT_ATTENDED")).toBe(true);
  });

  it("matches a specific event status exactly", () => {
    const events = [makeEvent({ eventStatus: "POSTPONED" }), makeEvent({ eventStatus: "CANCELLED" })];
    const result = filterEvents(events, { ...baseFilters, eventStatus: "CANCELLED" });
    expect(result.map((e) => e.eventStatus)).toEqual(["CANCELLED"]);
  });

  it("upcomingOnly drops events strictly before today and keeps events on today", () => {
    const today = new Date(Date.UTC(2026, 7, 14));
    const events = [
      makeEvent({ eventDate: new Date(Date.UTC(2026, 7, 13)) }), // past, dropped
      makeEvent({ eventDate: new Date(Date.UTC(2026, 7, 14)) }), // today, kept
      makeEvent({ eventDate: new Date(Date.UTC(2026, 7, 15)) }), // future, kept
    ];
    const result = filterEvents(events, { ...baseFilters, upcomingOnly: true }, today);
    expect(result).toHaveLength(2);
  });
});

describe("compareEvents / sortEvents", () => {
  it("sorts by date descending by default direction", () => {
    const events = [
      makeEvent({ eventDate: new Date(Date.UTC(2026, 0, 1)) }),
      makeEvent({ eventDate: new Date(Date.UTC(2026, 5, 1)) }),
    ];
    const result = sortEvents(events, "date-desc");
    expect(result.map((e) => e.eventDate.getUTCMonth())).toEqual([5, 0]);
  });

  it("sorts by date ascending", () => {
    const events = [
      makeEvent({ eventDate: new Date(Date.UTC(2026, 5, 1)) }),
      makeEvent({ eventDate: new Date(Date.UTC(2026, 0, 1)) }),
    ];
    const result = sortEvents(events, "date-asc");
    expect(result.map((e) => e.eventDate.getUTCMonth())).toEqual([0, 5]);
  });

  it("breaks same-day ties by startTime, direction-matched", () => {
    const day = new Date(Date.UTC(2026, 7, 14));
    const early = makeEvent({ eventDate: day, startTime: "10:00" });
    const late = makeEvent({ eventDate: day, startTime: "19:00" });

    expect(sortEvents([late, early], "date-asc").map((e) => e.startTime)).toEqual(["10:00", "19:00"]);
    expect(sortEvents([early, late], "date-desc").map((e) => e.startTime)).toEqual(["19:00", "10:00"]);
  });

  it("always sorts a null startTime last, regardless of direction", () => {
    const day = new Date(Date.UTC(2026, 7, 14));
    const withTime = makeEvent({ eventDate: day, startTime: "10:00" });
    const noTime = makeEvent({ eventDate: day, startTime: null });

    expect(compareEvents(noTime, withTime, "date-asc")).toBeGreaterThan(0);
    expect(compareEvents(noTime, withTime, "date-desc")).toBeGreaterThan(0);
    expect(compareEvents(withTime, noTime, "date-asc")).toBeLessThan(0);
    expect(compareEvents(withTime, noTime, "date-desc")).toBeLessThan(0);
  });
});
