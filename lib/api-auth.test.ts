import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { apiToken: { findUnique: vi.fn(), update: vi.fn() } },
}));

import { prisma } from "@/lib/prisma";
import { authenticateApiRequest } from "./api-auth";
import { hashApiToken } from "./api-tokens";

const mockPrisma = prisma as unknown as { apiToken: Record<"findUnique" | "update", ReturnType<typeof vi.fn>> };

function req(authorization?: string) {
  return new Request("http://localhost/api/v1/events", {
    headers: authorization ? { authorization } : {},
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("authenticateApiRequest", () => {
  it("returns null without touching the DB when there's no bearer token", async () => {
    expect(await authenticateApiRequest(req())).toBeNull();
    expect(mockPrisma.apiToken.findUnique).not.toHaveBeenCalled();
  });

  it("looks the token up by its hash and returns the owner's id", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: null,
      user: { id: "user-1", status: "ACTIVE" },
    } as never);

    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toBe("user-1");
    expect(mockPrisma.apiToken.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: hashApiToken("ll_secret") });
    expect(mockPrisma.apiToken.update).toHaveBeenCalledWith({ where: { id: "tok-1" }, data: { lastUsedAt: expect.any(Date) } });
  });

  it("rejects an unknown token", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce(null as never);
    expect(await authenticateApiRequest(req("Bearer ll_unknown"))).toBeNull();
  });

  it("rejects a token whose user is locked, so an Admin lock applies to API access immediately", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: null,
      user: { id: "user-1", status: "LOCKED" },
    } as never);
    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toBeNull();
  });

  it("skips the lastUsedAt write when it was bumped within the last minute", async () => {
    mockPrisma.apiToken.findUnique.mockResolvedValueOnce({
      id: "tok-1",
      lastUsedAt: new Date(Date.now() - 10_000),
      user: { id: "user-1", status: "ACTIVE" },
    } as never);
    expect(await authenticateApiRequest(req("Bearer ll_secret"))).toBe("user-1");
    expect(mockPrisma.apiToken.update).not.toHaveBeenCalled();
  });
});
