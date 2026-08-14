import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { createSessionToken, isValidPassword, isValidSessionToken } from "./auth";

const ORIGINAL_APP_PASSWORD = process.env.APP_PASSWORD;

beforeEach(() => {
  delete process.env.APP_PASSWORD;
});

afterEach(() => {
  if (ORIGINAL_APP_PASSWORD === undefined) {
    delete process.env.APP_PASSWORD;
  } else {
    process.env.APP_PASSWORD = ORIGINAL_APP_PASSWORD;
  }
});

describe("createSessionToken", () => {
  it("returns null when APP_PASSWORD is unset", async () => {
    expect(await createSessionToken()).toBeNull();
  });

  it("is deterministic for the same secret", async () => {
    process.env.APP_PASSWORD = "secret1";
    const a = await createSessionToken();
    const b = await createSessionToken();
    expect(a).not.toBeNull();
    expect(a).toBe(b);
  });

  it("differs across secrets", async () => {
    process.env.APP_PASSWORD = "secret1";
    const a = await createSessionToken();
    process.env.APP_PASSWORD = "secret2";
    const b = await createSessionToken();
    expect(a).not.toBe(b);
  });
});

describe("isValidSessionToken", () => {
  it("accepts a token produced for the current secret", async () => {
    process.env.APP_PASSWORD = "secret1";
    const token = await createSessionToken();
    expect(await isValidSessionToken(token)).toBe(true);
  });

  it("rejects a wrong token", async () => {
    process.env.APP_PASSWORD = "secret1";
    expect(await isValidSessionToken("wrong-token")).toBe(false);
  });

  it("rejects null/undefined", async () => {
    process.env.APP_PASSWORD = "secret1";
    expect(await isValidSessionToken(null)).toBe(false);
    expect(await isValidSessionToken(undefined)).toBe(false);
  });

  it("rejects everything when APP_PASSWORD is unset", async () => {
    expect(await isValidSessionToken("anything")).toBe(false);
  });
});

describe("isValidPassword", () => {
  it("accepts a matching password", () => {
    process.env.APP_PASSWORD = "correct-horse";
    expect(isValidPassword("correct-horse")).toBe(true);
  });

  it("rejects a same-length but different password", () => {
    process.env.APP_PASSWORD = "correct-horse";
    expect(isValidPassword("correct-horsf")).toBe(false);
  });

  it("rejects everything when APP_PASSWORD is unset", () => {
    expect(isValidPassword("anything")).toBe(false);
  });
});
