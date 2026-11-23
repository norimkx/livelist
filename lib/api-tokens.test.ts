import { describe, it, expect } from "vitest";

import { API_TOKEN_PREFIX, generateApiToken, hashApiToken, parseBearerToken } from "./api-tokens";

describe("generateApiToken", () => {
  it("returns a prefixed token, its sha256 hash, and a short display prefix", () => {
    const { token, tokenHash, prefix } = generateApiToken();
    expect(token.startsWith(API_TOKEN_PREFIX)).toBe(true);
    expect(token).toMatch(/^ll_[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toBe(hashApiToken(token));
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(prefix).toBe(token.slice(0, 9));
  });

  it("generates distinct tokens", () => {
    expect(generateApiToken().token).not.toBe(generateApiToken().token);
  });
});

describe("parseBearerToken", () => {
  it("extracts a ll_ token from a Bearer header (case-insensitive scheme)", () => {
    expect(parseBearerToken("Bearer ll_abc")).toBe("ll_abc");
    expect(parseBearerToken("bearer   ll_abc  ")).toBe("ll_abc");
  });

  it("rejects missing, non-Bearer, or non-ll_ values", () => {
    expect(parseBearerToken(null)).toBeNull();
    expect(parseBearerToken("")).toBeNull();
    expect(parseBearerToken("Basic ll_abc")).toBeNull();
    expect(parseBearerToken("Bearer abc")).toBeNull();
    expect(parseBearerToken("Bearer ll_a ll_b")).toBeNull();
  });
});
