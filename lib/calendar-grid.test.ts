import { describe, it, expect } from "vitest";

import { addMonths, buildMonthGrid, dateKey } from "./calendar-grid";

describe("addMonths", () => {
  it("moves forward within the same year", () => {
    expect(addMonths({ year: 2026, month: 3 }, 2)).toEqual({ year: 2026, month: 5 });
  });

  it("moves backward within the same year", () => {
    expect(addMonths({ year: 2026, month: 5 }, -2)).toEqual({ year: 2026, month: 3 });
  });

  it("rolls December forward into next January", () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
  });

  it("rolls January backward into previous December", () => {
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });

  it("handles a multi-year delta", () => {
    expect(addMonths({ year: 2026, month: 0 }, 14)).toEqual({ year: 2027, month: 2 });
  });
});

describe("dateKey", () => {
  it("zero-pads month and day", () => {
    expect(dateKey(2026, 0, 5)).toBe("2026-01-05");
  });

  it("uses 1-indexed month in the output", () => {
    expect(dateKey(2026, 11, 25)).toBe("2026-12-25");
  });
});

describe("buildMonthGrid", () => {
  it("always returns exactly 42 cells", () => {
    expect(buildMonthGrid(2026, 7)).toHaveLength(42);
  });

  it("starts the grid on the Sunday on/before the 1st", () => {
    const cells = buildMonthGrid(2026, 7); // August 2026: Aug 1 is a Saturday
    expect(cells[0].getUTCDay()).toBe(0);
    // The 1st itself should be the 7th cell (index 6) since Aug 1 is a Saturday.
    expect(cells[6].getUTCFullYear()).toBe(2026);
    expect(cells[6].getUTCMonth()).toBe(7);
    expect(cells[6].getUTCDate()).toBe(1);
  });

  it("handles leap-year February correctly", () => {
    const cells = buildMonthGrid(2024, 1); // Feb 2024, leap year, 29 days
    const febDates = cells.filter((d) => d.getUTCMonth() === 1).map((d) => d.getUTCDate());
    expect(febDates).toContain(29);
    expect(febDates).not.toContain(30);
  });

  it("overflows into the next year for a December grid", () => {
    const cells = buildMonthGrid(2026, 11); // December 2026
    const last = cells[cells.length - 1];
    expect(last.getUTCFullYear()).toBeGreaterThanOrEqual(2026);
  });
});
