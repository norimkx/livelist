import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { createSessionToken, verifySessionToken, signPayload, verifyPayload, timingSafeEqual } from "./auth";

const ORIGINAL_SESSION_SECRET = process.env.SESSION_SECRET;

beforeEach(() => {
  delete process.env.SESSION_SECRET;
});

afterEach(() => {
  if (ORIGINAL_SESSION_SECRET === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = ORIGINAL_SESSION_SECRET;
  }
  vi.useRealTimers();
});

describe("createSessionToken", () => {
  it("throws when SESSION_SECRET is unset", async () => {
    await expect(createSessionToken("user-1")).rejects.toThrow();
  });

  it("embeds the userId and is verifiable with the same secret", async () => {
    process.env.SESSION_SECRET = "secret1";
    const token = await createSessionToken("user-1");
    expect(await verifySessionToken(token)).toEqual({ userId: "user-1" });
  });

  it("produces different tokens across secrets", async () => {
    process.env.SESSION_SECRET = "secret1";
    const a = await createSessionToken("user-1");
    process.env.SESSION_SECRET = "secret2";
    const b = await createSessionToken("user-1");
    expect(a).not.toBe(b);
  });
});

describe("verifySessionToken", () => {
  it("rejects a token signed with a different secret", async () => {
    process.env.SESSION_SECRET = "secret1";
    const token = await createSessionToken("user-1");
    process.env.SESSION_SECRET = "secret2";
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    process.env.SESSION_SECRET = "secret1";
    const token = await createSessionToken("user-1");
    expect(await verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it("rejects null/undefined", async () => {
    process.env.SESSION_SECRET = "secret1";
    expect(await verifySessionToken(null)).toBeNull();
    expect(await verifySessionToken(undefined)).toBeNull();
  });

  it("rejects everything when SESSION_SECRET is unset", async () => {
    expect(await verifySessionToken("anything")).toBeNull();
  });

  it("rejects an expired token", async () => {
    process.env.SESSION_SECRET = "secret1";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const token = await createSessionToken("user-1", 60);
    vi.setSystemTime(new Date("2026-01-01T00:02:00Z"));
    expect(await verifySessionToken(token)).toBeNull();
  });
});

describe("signPayload/verifyPayload", () => {
  it("round-trips an arbitrary payload", async () => {
    process.env.SESSION_SECRET = "secret1";
    const token = await signPayload({ purpose: "register", pendingUserId: "abc" }, 300);
    const payload = await verifyPayload<{ purpose: string; pendingUserId: string }>(token);
    expect(payload?.purpose).toBe("register");
    expect(payload?.pendingUserId).toBe("abc");
  });
});

describe("timingSafeEqual", () => {
  it("returns true for identical strings", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
  });

  it("returns false for different strings of the same length", () => {
    expect(timingSafeEqual("abc", "abd")).toBe(false);
  });

  it("returns false for different-length strings", () => {
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});
