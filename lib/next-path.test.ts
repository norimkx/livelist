import { describe, expect, it } from "vitest";

import { loginPathWithNext, safeNextPath, unauthenticatedRedirectPath } from "./next-path";

describe("safeNextPath", () => {
  it.each(["/", "/events/abc", "/settlements", "/events?year=2026&q=a%20b"])("accepts same-origin path %s", (v) => {
    expect(safeNextPath(v)).toBe(v);
  });

  it.each([
    null,
    undefined,
    "",
    "events",
    "https://evil.example.com",
    "//evil.example.com",
    "/\\evil.example.com",
    "javascript:alert(1)",
    "/\t/evil.example.com",
    "/\n/evil.example.com",
  ])("falls back to / for unsafe value %j", (v) => {
    expect(safeNextPath(v)).toBe("/");
  });
});

describe("loginPathWithNext", () => {
  it("encodes the original path and query into ?next=", () => {
    expect(loginPathWithNext("/events", "?year=2026")).toBe("/login?next=%2Fevents%3Fyear%3D2026");
  });

  it("omits ?next= for the root path", () => {
    expect(loginPathWithNext("/", "")).toBe("/login");
  });

  it("omits ?next= for a path that wouldn't pass safeNextPath", () => {
    expect(loginPathWithNext("//evil.example.com", "")).toBe("/login");
  });
});

describe("unauthenticatedRedirectPath", () => {
  it("sends the top page to the introduction page", () => {
    expect(unauthenticatedRedirectPath("/", "")).toBe("/about");
  });

  it("sends the top page with a query to the introduction page too", () => {
    expect(unauthenticatedRedirectPath("/", "?foo=1")).toBe("/about");
  });

  it("sends any other page to the login page with ?next=", () => {
    expect(unauthenticatedRedirectPath("/events/x", "")).toBe("/login?next=%2Fevents%2Fx");
  });
});
