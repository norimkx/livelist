import { describe, it, expect } from "vitest";

import {
  eventDateOnly,
  formatEventDate,
  formatEventDateOnly,
  formatEventMonthDay,
  formatYen,
  parseCompanions,
  perPersonAmount,
  syncCompanionsToTicketCount,
  toJstMidnightUtc,
  unsettledAmount,
  unsettledCompanionCount,
  type Companion,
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

describe("parseCompanions", () => {
  it("returns an empty array for a non-array input", () => {
    expect(parseCompanions(null)).toEqual([]);
    expect(parseCompanions(undefined)).toEqual([]);
    expect(parseCompanions("not an array")).toEqual([]);
  });

  it("keeps well-formed entries and coerces reimbursed to a strict boolean", () => {
    const result = parseCompanions([{ id: "c1", name: "山田太郎", reimbursed: true }]);
    expect(result).toEqual([{ id: "c1", name: "山田太郎", reimbursed: true }]);
  });

  it("drops malformed entries (missing id/name, non-object items)", () => {
    const result = parseCompanions([
      { id: "c1", name: "OK" },
      { id: "c2" }, // missing name
      { name: "no id" }, // missing id
      "not an object",
      null,
    ]);
    expect(result).toEqual([{ id: "c1", name: "OK", reimbursed: false }]);
  });
});

describe("syncCompanionsToTicketCount", () => {
  const c = (id: string, reimbursed = false): Companion => ({ id, name: `name-${id}`, reimbursed });

  it("collapses to an empty array when ticketCount is null, 0, or 1", () => {
    const existing = [c("a"), c("b")];
    expect(syncCompanionsToTicketCount(existing, null)).toEqual([]);
    expect(syncCompanionsToTicketCount(existing, 0)).toEqual([]);
    expect(syncCompanionsToTicketCount(existing, 1)).toEqual([]);
  });

  it("pads with blank rows when growing, preserving existing rows", () => {
    const existing = [c("a", true)];
    const result = syncCompanionsToTicketCount(existing, 3); // target = 2
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(c("a", true));
    expect(result[1]).toMatchObject({ name: "", reimbursed: false });
    expect(typeof result[1].id).toBe("string");
    expect(result[1].id.length).toBeGreaterThan(0);
  });

  it("truncates from the end when shrinking, preserving earlier rows", () => {
    const existing = [c("a"), c("b", true), c("c")];
    const result = syncCompanionsToTicketCount(existing, 2); // target = 1
    expect(result).toEqual([c("a")]);
  });

  it("returns the same array reference when already in sync", () => {
    const existing = [c("a"), c("b")];
    expect(syncCompanionsToTicketCount(existing, 3)).toBe(existing);
  });
});

describe("unsettledCompanionCount", () => {
  it("returns 0 when ticketCount is missing or below 2", () => {
    expect(unsettledCompanionCount(null, [])).toBe(0);
    expect(unsettledCompanionCount(1, [])).toBe(0);
  });

  it("subtracts the ticket holder and settled companions", () => {
    const companions = [
      { id: "a", name: "A", reimbursed: true },
      { id: "b", name: "B", reimbursed: false },
      { id: "c", name: "C", reimbursed: false },
    ];
    // ticketCount 4 -> 3 non-self tickets, 1 settled -> 2 unsettled
    expect(unsettledCompanionCount(4, companions)).toBe(2);
  });

  it("clamps at 0 when settled count exceeds ticketCount - 1", () => {
    const companions = [
      { id: "a", name: "A", reimbursed: true },
      { id: "b", name: "B", reimbursed: true },
      { id: "c", name: "C", reimbursed: true },
    ];
    expect(unsettledCompanionCount(2, companions)).toBe(0);
  });
});

describe("unsettledAmount", () => {
  it("returns 0 when totalAmount or ticketCount is missing", () => {
    expect(unsettledAmount(null, 3, [])).toBe(0);
    expect(unsettledAmount(10000, null, [])).toBe(0);
  });

  it("multiplies the unsettled count by the (rounded-up) per-person amount", () => {
    const companions = [
      { id: "a", name: "A", reimbursed: true },
      { id: "b", name: "B", reimbursed: false },
    ];
    // ticketCount 3 -> perPerson = ceil(10000/3) = 3334, unsettled count = 1
    expect(unsettledAmount(10000, 3, companions)).toBe(3334);
  });
});
