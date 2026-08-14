import { describe, it, expect } from "vitest";

import { eventDateOnly, formatEventDate, formatEventDateOnly, formatEventMonthDay, toJstMidnightUtc } from "./format";

describe("toJstMidnightUtc", () => {
  it("keeps an instant before the JST-midnight boundary on the same JST day", () => {
    const result = toJstMidnightUtc(new Date("2026-08-13T14:59:59Z"));
    expect(result.toISOString()).toBe("2026-08-13T00:00:00.000Z");
  });

  it("rolls an instant at/after the JST-midnight boundary to the next JST day", () => {
    const result = toJstMidnightUtc(new Date("2026-08-13T15:00:00Z"));
    expect(result.toISOString()).toBe("2026-08-14T00:00:00.000Z");
  });
});

describe("formatEventDateOnly / formatEventMonthDay", () => {
  const event = { eventDate: new Date(Date.UTC(2024, 0, 1)) }; // Monday

  it("formats with year and Japanese weekday", () => {
    expect(formatEventDateOnly(event)).toBe("2024/1/1(月)");
  });

  it("formats without year", () => {
    expect(formatEventMonthDay(event)).toBe("1/1(月)");
  });
});

describe("formatEventDate", () => {
  const base = { eventDate: new Date(Date.UTC(2024, 0, 1)) };

  it("appends startTime when present", () => {
    expect(formatEventDate({ ...base, startTime: "19:00", openTime: "18:00" })).toBe("2024/1/1(月) 19:00");
  });

  it("falls back to openTime when startTime is absent", () => {
    expect(formatEventDate({ ...base, startTime: null, openTime: "18:00" })).toBe("2024/1/1(月) 18:00");
  });

  it("omits the time part when neither is set", () => {
    expect(formatEventDate({ ...base, startTime: null, openTime: null })).toBe("2024/1/1(月)");
  });
});

describe("eventDateOnly", () => {
  it("strips any time-of-day component, keeping the UTC Y/M/D", () => {
    const result = eventDateOnly({ eventDate: new Date(Date.UTC(2024, 5, 15, 23, 59, 59)) });
    expect(result.toISOString()).toBe("2024-06-15T00:00:00.000Z");
  });
});
