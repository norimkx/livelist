import { describe, it, expect } from "vitest";

import {
  companionAmounts,
  eventDateOnly,
  formatEventDate,
  formatEventDateOnly,
  formatEventMonthDay,
  formatYen,
  parseCompanions,
  perPersonAmount,
  selfAmount,
  syncCompanionsToTicketCount,
  toJstMidnightUtc,
  unsettledAmount,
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

  it("returns 0 for a free event (totalAmount 0)", () => {
    expect(perPersonAmount(0, 3)).toBe(0);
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
    expect(result).toEqual([{ id: "c1", name: "山田太郎", reimbursed: true, amountOverride: null }]);
  });

  it("drops malformed entries (missing id/name, non-object items)", () => {
    const result = parseCompanions([
      { id: "c1", name: "OK" },
      { id: "c2" }, // missing name
      { name: "no id" }, // missing id
      "not an object",
      null,
    ]);
    expect(result).toEqual([{ id: "c1", name: "OK", reimbursed: false, amountOverride: null }]);
  });

  it("keeps a well-formed amountOverride and drops a malformed one to null", () => {
    const result = parseCompanions([
      { id: "c1", name: "山田太郎", reimbursed: false, amountOverride: 7590 },
      { id: "c2", name: "鈴木花子", reimbursed: false, amountOverride: "7590" },
      { id: "c3", name: "佐藤次郎", reimbursed: false, amountOverride: NaN },
    ]);
    expect(result).toEqual([
      { id: "c1", name: "山田太郎", reimbursed: false, amountOverride: 7590 },
      { id: "c2", name: "鈴木花子", reimbursed: false, amountOverride: null },
      { id: "c3", name: "佐藤次郎", reimbursed: false, amountOverride: null },
    ]);
  });
});

describe("syncCompanionsToTicketCount", () => {
  const c = (id: string, reimbursed = false): Companion => ({
    id,
    name: `name-${id}`,
    reimbursed,
    amountOverride: null,
  });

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

describe("selfAmount", () => {
  const c = (id: string, amountOverride: number | null = null): Companion => ({
    id,
    name: `name-${id}`,
    reimbursed: false,
    amountOverride,
  });

  it("returns null when totalAmount or ticketCount is missing", () => {
    expect(selfAmount(null, 2, [])).toBeNull();
    expect(selfAmount(10000, null, [])).toBeNull();
  });

  it("returns 0 for a free event (totalAmount 0)", () => {
    expect(selfAmount(0, 2, [c("a")])).toBe(0);
  });

  it("matches perPersonAmount when no companion has an override", () => {
    const companions = [c("a"), c("b")];
    expect(selfAmount(10000, 3, companions)).toBe(perPersonAmount(10000, 3));
  });

  it("splits only the amount left after subtracting overrides, across self + non-overridden companions", () => {
    // self + 1 companion overridden to 7590 -> self pays 18480 - 7590 = 10890
    expect(selfAmount(18480, 2, [c("a", 7590)])).toBe(10890);
  });
});

describe("companionAmounts", () => {
  const c = (id: string, amountOverride: number | null = null): Companion => ({
    id,
    name: `name-${id}`,
    reimbursed: false,
    amountOverride,
  });

  it("returns null for every companion when totalAmount or ticketCount is missing", () => {
    expect(companionAmounts(null, 2, [c("a")])).toEqual([null]);
    expect(companionAmounts(10000, null, [c("a")])).toEqual([null]);
  });

  it("returns 0 for every companion of a free event (totalAmount 0)", () => {
    expect(companionAmounts(0, 3, [c("a"), c("b")])).toEqual([0, 0]);
  });

  it("falls back to the same even split as perPersonAmount when no companion has an override", () => {
    const companions = [c("a"), c("b")];
    expect(companionAmounts(10000, 3, companions)).toEqual([
      perPersonAmount(10000, 3),
      perPersonAmount(10000, 3),
    ]);
  });

  it("uses the override for that companion and splits the remainder across the rest", () => {
    // self + 1 companion, companion overridden to 7590 -> self/remainder = 18480 - 7590 = 10890
    const companions = [c("a", 7590)];
    expect(companionAmounts(18480, 2, companions)).toEqual([7590]);
  });

  it("splits the remaining amount evenly across non-overridden companions", () => {
    // ticketCount 4 (self + 3 companions), one companion overridden to 5000
    // remaining = 30000 - 5000 = 25000, remaining people = 4 - 1 = 3
    const companions = [c("a", 5000), c("b"), c("c")];
    const result = companionAmounts(30000, 4, companions);
    expect(result[0]).toBe(5000);
    expect(result[1]).toBe(Math.ceil(25000 / 3));
    expect(result[2]).toBe(Math.ceil(25000 / 3));
  });
});

describe("unsettledAmount", () => {
  it("returns 0 when totalAmount or ticketCount is missing", () => {
    expect(unsettledAmount(null, 3, [])).toBe(0);
    expect(unsettledAmount(10000, null, [])).toBe(0);
  });

  it("sums only unreimbursed companions' amounts", () => {
    const companions = [
      { id: "a", name: "A", reimbursed: true, amountOverride: null },
      { id: "b", name: "B", reimbursed: false, amountOverride: null },
    ];
    // ticketCount 3 -> perPerson = ceil(10000/3) = 3334, only "b" unsettled
    expect(unsettledAmount(10000, 3, companions)).toBe(3334);
  });

  it("uses each companion's overridden amount when reconciling the unsettled total", () => {
    const companions = [
      { id: "a", name: "A", reimbursed: false, amountOverride: 7590 },
      { id: "b", name: "B", reimbursed: false, amountOverride: null },
    ];
    // ticketCount 2 -> "a" owes its override 7590, "b" (fallback) owes 18480 - 7590 = 10890
    expect(unsettledAmount(18480, 2, companions)).toBe(7590 + 10890);
  });
});
