import { describe, it, expect } from "vitest";

import { clientIpFromHeaders } from "./client-ip";

describe("clientIpFromHeaders", () => {
  it("prefers X-Real-IP set by the proxy", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "203.0.113.5", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.5");
  });

  it("falls back to the last (proxy-appended) X-Forwarded-For entry, ignoring client-supplied ones", () => {
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
  });

  it("returns unknown without either header", () => {
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": " , " }))).toBe("unknown");
  });
});
