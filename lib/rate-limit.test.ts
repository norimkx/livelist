import { describe, it, expect } from "vitest";

import { createRateLimiter } from "./rate-limit";

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("createRateLimiter consume", () => {
  it("allows up to the limit within a window, then rejects with crossed set only once", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: c.now });

    expect([1, 2, 3].map(() => limiter.consume("ip").allowed)).toEqual([true, true, true]);
    const fourth = limiter.consume("ip");
    expect(fourth).toEqual({ allowed: false, retryAfterSec: 60, crossed: true });
    expect(limiter.consume("ip")).toMatchObject({ allowed: false, crossed: false });
  });

  it("keeps keys independent", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("b").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(false);
  });

  it("resets after the window and reports the remaining wait", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: c.now });
    limiter.consume("ip");
    c.advance(45_000);
    expect(limiter.consume("ip")).toMatchObject({ allowed: false, retryAfterSec: 15 });
    c.advance(15_000);
    expect(limiter.consume("ip").allowed).toBe(true);
  });

  it("counts a cost greater than one", () => {
    const limiter = createRateLimiter({ limit: 10, windowMs: 60_000, now: () => 0 });
    expect(limiter.consume("tok", 10).allowed).toBe(true);
    expect(limiter.consume("tok", 1)).toMatchObject({ allowed: false, crossed: true });
  });
});

describe("createRateLimiter failures", () => {
  it("blocks once `limit` failures were recorded, flagging only the failure that reached it", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: () => 0 });
    expect(limiter.isBlocked("ip").blocked).toBe(false);
    expect(limiter.recordFailure("ip").nowBlocked).toBe(false);
    expect(limiter.recordFailure("ip").nowBlocked).toBe(false);
    expect(limiter.isBlocked("ip").blocked).toBe(false);
    expect(limiter.recordFailure("ip").nowBlocked).toBe(true);
    expect(limiter.isBlocked("ip")).toEqual({ blocked: true, retryAfterSec: 60 });
    expect(limiter.recordFailure("ip").nowBlocked).toBe(false);
  });

  it("isBlocked doesn't count anything", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.isBlocked("ip");
    expect(limiter.size()).toBe(0);
  });

  it("unblocks when the window passes", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: c.now });
    limiter.recordFailure("ip");
    expect(limiter.isBlocked("ip").blocked).toBe(true);
    c.advance(60_000);
    expect(limiter.isBlocked("ip").blocked).toBe(false);
  });
});

describe("createRateLimiter memory bound", () => {
  it("drops expired keys first, then the oldest live ones, when maxKeys is reached", () => {
    const c = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 3, now: c.now });
    limiter.consume("expired");
    c.advance(1000);
    for (const key of ["a", "b", "c"]) limiter.consume(key);
    expect(limiter.size()).toBe(3);

    limiter.consume("d");
    expect(limiter.size()).toBe(3);
    // "a" was the oldest live key, so it was evicted and starts fresh...
    expect(limiter.consume("a").allowed).toBe(true);
    // ...while "c" is still tracked and over its limit.
    expect(limiter.consume("c").allowed).toBe(false);
  });
});
