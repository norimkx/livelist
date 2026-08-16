import { describe, it, expect } from "vitest";

import { googleMapsUrl, PENDING_TICKET_STATUSES, SETTLEABLE_TICKET_STATUSES } from "./constants";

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
  it("is exactly PURCHASED and NOT_ATTENDED", () => {
    expect(SETTLEABLE_TICKET_STATUSES).toEqual(["PURCHASED", "NOT_ATTENDED"]);
  });
});
