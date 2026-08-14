import { describe, it, expect } from "vitest";

import {
  eventDateOnly,
  formatEventDate,
  formatEventDateOnly,
  formatEventMonthDay,
  formatYen,
  perPersonAmount,
  toJstMidnightUtc,
} from "./format";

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

describe("formatYen", () => {
  it("formats a whole-yen amount with no decimal places", () => {
    expect(formatYen(12345)).toBe("￥12,345");
  });

  it("formats zero", () => {
    expect(formatYen(0)).toBe("￥0");
  });
});

describe("perPersonAmount", () => {
  it("divides evenly when totalAmount is a multiple of ticketCount", () => {
    expect(perPersonAmount(12000, 3)).toBe(4000);
  });

  it("rounds up when the split doesn't divide evenly", () => {
    expect(perPersonAmount(10000, 3)).toBe(3334);
  });

  it("returns null when totalAmount is missing", () => {
    expect(perPersonAmount(null, 3)).toBeNull();
  });

  it("returns null when ticketCount is missing or zero", () => {
    expect(perPersonAmount(10000, null)).toBeNull();
    expect(perPersonAmount(10000, 0)).toBeNull();
  });
});
