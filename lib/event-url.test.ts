import { describe, expect, it } from "vitest";

import { eventEditPath, eventEditUrl, isEventFormPath } from "./event-url";

describe("eventEditPath", () => {
  it("builds the /events/[id] edit page path", () => {
    expect(eventEditPath("abc123")).toBe("/events/abc123");
  });

  it("encodes the id", () => {
    expect(eventEditPath("a b/c")).toBe("/events/a%20b%2Fc");
  });
});

describe("isEventFormPath", () => {
  it.each(["/events/new", "/events/abc123"])("matches %s", (p) => {
    expect(isEventFormPath(p)).toBe(true);
  });

  it.each(["/events", "/events/", "/events/abc/extra", "/settlements", "/"])("does not match %s", (p) => {
    expect(isEventFormPath(p)).toBe(false);
  });
});

describe("eventEditUrl", () => {
  it("prefixes the origin", () => {
    expect(eventEditUrl("abc", "https://example.com")).toBe("https://example.com/events/abc");
  });

  it("strips trailing slashes from the origin", () => {
    expect(eventEditUrl("abc", "https://example.com/")).toBe("https://example.com/events/abc");
  });

  it("falls back to the relative path without an origin", () => {
    expect(eventEditUrl("abc")).toBe("/events/abc");
    expect(eventEditUrl("abc", "")).toBe("/events/abc");
  });
});
