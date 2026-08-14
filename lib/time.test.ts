import { describe, it, expect } from "vitest";

import { addHoursToTime, defaultEndTime, isOvernight, isValidTime } from "./time";

describe("isValidTime", () => {
  it.each(["00:00", "23:59", "09:30"])("accepts valid HH:mm value %s", (v) => {
    expect(isValidTime(v)).toBe(true);
  });

  it.each(["24:00", "12:60", "1:00", "9:5", ""])("rejects invalid value %s", (v) => {
    expect(isValidTime(v)).toBe(false);
  });

  it("rejects null and undefined", () => {
    expect(isValidTime(null)).toBe(false);
    expect(isValidTime(undefined)).toBe(false);
  });
});

describe("addHoursToTime", () => {
  it("adds hours without wrapping", () => {
    expect(addHoursToTime("10:00", 2)).toBe("12:00");
  });

  it("wraps forward past midnight", () => {
    expect(addHoursToTime("23:00", 2)).toBe("01:00");
  });

  it("wraps backward for negative hours", () => {
    expect(addHoursToTime("01:00", -2)).toBe("23:00");
  });
});

describe("isOvernight", () => {
  it("is true when end time is strictly after start time", () => {
    expect(isOvernight("19:00", "22:00")).toBe(false);
  });

  it("is true when end time is before start time (crosses midnight)", () => {
    expect(isOvernight("23:00", "04:00")).toBe(true);
  });

  it("is true when end time equals start time (24h event)", () => {
    expect(isOvernight("10:00", "10:00")).toBe(true);
  });

  it("returns false (not throw) for invalid input", () => {
    expect(isOvernight("bad", "10:00")).toBe(false);
    expect(isOvernight("10:00", "bad")).toBe(false);
  });
});

describe("defaultEndTime", () => {
  it("adds two hours", () => {
    expect(defaultEndTime("10:00")).toBe("12:00");
  });

  it("wraps past midnight", () => {
    expect(defaultEndTime("23:00")).toBe("01:00");
  });
});
