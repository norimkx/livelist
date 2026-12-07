import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { apiToken: { findUnique: vi.fn(), update: vi.fn() } },
}));

vi.mock("@/lib/discord-notify", () => ({ notifyDiscord: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { notifyDiscord } from "@/lib/discord-notify";
import { resetRateLimitsForTests } from "@/lib/rate-limit-policies";
import { authenticateApiRequest, consumeApiQuota } from "./api-auth";
import { hashApiToken } from "./api-tokens";

const mockPrisma = prisma as unknown as { apiToken: Record<"findUnique" | "update", ReturnType<typeof vi.fn>> };

function req(authorization?: string, ip = "203.0.113.5") {
  return new Request("http://localhost/api/v1/events", {
    headers: { "x-real-ip": ip, ...(authorization ? { authorization } : {}) },
  });
}

const UNAUTHORIZED = { ok: false, reason: "unauthorized" };

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitsForTests();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("authenticateApiRequest", () => {
  it("returns null without touching the DB when there's no bearer token", async () => {
    expect(await authenticateApiRequest(req())).toEqual(UNAUTHORIZED);
    expect(mockPrisma.apiToken.findUnique).not.toHaveBeenCalled();
  });

  it("looks the token up by its hash and returns the owner's id", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: null,
      user: { id: "user-1", status: "ACTIVE" },
    } as never);

    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toEqual({ ok: true, userId: "user-1", tokenId: "tok-1" });
    expect(mockPrisma.apiToken.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: hashApiToken("ll_secret") });
    expect(mockPrisma.apiToken.update).toHaveBeenCalledWith({ where: { id: "tok-1" }, data: { lastUsedAt: expect.any(Date) } });
  });

  it("rejects an unknown token", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce(null as never);
    expect(await authenticateApiRequest(req("Bearer ll_unknown"))).toEqual(UNAUTHORIZED);
  });

  it("rejects a token whose user is locked, so an Admin lock applies to API access immediately", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: null,
      user: { id: "user-1", status: "LOCKED" },
    } as never);
    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toEqual(UNAUTHORIZED);
  });

  it("skips the lastUsedAt write when it was bumped within the last minute", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: new Date(Date.now() - 10_000),
      user: { id: "user-1", status: "ACTIVE" },
    } as never);
    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toEqual({ ok: true, userId: "user-1", tokenId: "tok-1" });
    expect(mockPrisma.apiToken.update).not.toHaveBeenCalled();
  });

  it("blocks an IP after 20 unknown tokens in 10 minutes, without hitting the DB, and notifies once", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValue(null as never);
    for (let i = 0; i < 20; i++) {
      expect(await authenticateApiRequest(req(`Bearer ll_guess${i}`))).toEqual(UNAUTHORIZED);
    }
    expect(notifyDiscord).toHaveBeenCalledTimes(1);
    mockPrisma.apiToken.findUnique.mockClear();

    const blocked = await authenticateApiRequest(req("Bearer ll_guess20"));
    expect(blocked).toMatchObject({ ok: false, reason: "rate_limited" });
    expect(mockPrisma.apiToken.findUnique).not.toHaveBeenCalled();

    // Another IP is unaffected.
    expect(await authenticateApiRequest(req("Bearer ll_guess21", "198.51.100.7"))).toEqual(UNAUTHORIZED);
    expect(mockPrisma.apiToken.findUnique).toHaveBeenCalledTimes(1);
  });

  it("doesn't count a locked user's valid token as a guessing failure", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValue({
      id: "tok-1",
      lastUsedAt: new Date(),
      user: { id: "user-1", status: "LOCKED" },
    } as never);
    for (let i = 0; i < 25; i++) await authenticateApiRequest(req("Bearer ll_secret"));
    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toEqual(UNAUTHORIZED);
  });
});

describe("consumeApiQuota", () => {
  const auth = { userId: "user-1", tokenId: "tok-1" };

  it("allows 300 requests a minute per token, then asks to retry", () => {
    for (let i = 0; i < 300; i++) expect(consumeApiQuota(auth)).toBeNull();
    expect(consumeApiQuota(auth)).toEqual(expect.any(Number));
    expect(notifyDiscord).toHaveBeenCalledTimes(1);
    expect(consumeApiQuota({ userId: "user-2", tokenId: "tok-2" })).toBeNull();
  });

  it("counts an MCP batch's messages", () => {
    expect(consumeApiQuota(auth, 300)).toBeNull();
    expect(consumeApiQuota(auth, 1)).not.toBeNull();
  });
});
