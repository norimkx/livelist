import { describe, it, expect } from "vitest";

import {
  CANCELLED_EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_OPTIONS,
  googleMapsUrl,
  PENDING_TICKET_STATUSES,
  SETTLEABLE_TICKET_STATUSES,
} from "./constants";

describe("googleMapsUrl", () => {
  it("builds a Google Maps search URL", () => {
    expect(googleMapsUrl("Zepp Tokyo")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Zepp%20Tokyo"
    );
  });

  it("URL-encodes special characters in the venue name", () => {
    expect(googleMapsUrl("東京ドーム & 周辺")).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("東京ドーム & 周辺")}`
    );
  });
});

describe("PENDING_TICKET_STATUSES", () => {
  it("is exactly NOT_PURCHASED and APPLIED", () => {
    expect(PENDING_TICKET_STATUSES).toEqual(["NOT_PURCHASED", "APPLIED"]);
  });
});

describe("SETTLEABLE_TICKET_STATUSES", () => {
  it("is exactly PURCHASED", () => {
    expect(SETTLEABLE_TICKET_STATUSES).toEqual(["PURCHASED"]);
  });
});

describe("EVENT_STATUS_OPTIONS", () => {
  it("lists POSTPONED, CANCELLED, NOT_ATTENDED in that order with their Japanese labels", () => {
    expect(EVENT_STATUS_OPTIONS).toEqual([
      { value: "POSTPONED", label: "延期" },
      { value: "CANCELLED", label: "中止" },
      { value: "NOT_ATTENDED", label: "不参加" },
    ]);
    expect(EVENT_STATUS_LABELS).toEqual({
      POSTPONED: "延期",
      CANCELLED: "中止",
      NOT_ATTENDED: "不参加",
    });
  });
});

describe("CANCELLED_EVENT_STATUSES", () => {
  it("is exactly POSTPONED and CANCELLED (excludes NOT_ATTENDED)", () => {
    expect(CANCELLED_EVENT_STATUSES).toEqual(["POSTPONED", "CANCELLED"]);
  });
});
