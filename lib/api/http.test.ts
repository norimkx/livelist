import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { apiToken: { findUnique: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/lib/discord-notify", () => ({ notifyDiscord: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { resetRateLimitsForTests } from "@/lib/rate-limit-policies";
import { withApiAuth } from "./http";

const mockFindUnique = prisma.apiToken.findUnique as unknown as ReturnType<typeof vi.fn>;

function req(token: string, ip = "203.0.113.5") {
  return new Request("http://localhost/api/v1/events", { headers: { authorization: `Bearer ${token}`, "x-real-ip": ip } });
}

const handler = withApiAuth(async (_request, userId) => Response.json({ userId }));

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitsForTests();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("withApiAuth", () => {
  it("returns 429 with Retry-After once an IP has sent 20 unknown tokens", async () => {
    mockFindUnique.mockResolvedValue(null);
    for (let i = 0; i < 20; i++) {
      expect((await handler(req(`ll_guess${i}`), undefined)).status).toBe(401);
    }
    const res = await handler(req("ll_guess20"), undefined);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await res.json()).error).toContain("リクエストが多すぎます");
  });

  it("lets a valid token make 300 requests a minute, then returns 429", async () => {
    mockFindUnique.mockResolvedValue({ id: "tok-1", lastUsedAt: new Date(), user: { id: "user-1", status: "ACTIVE" } });
    for (let i = 0; i < 300; i++) {
      expect((await handler(req("ll_valid"), undefined)).status).toBe(200);
    }
    const res = await handler(req("ll_valid"), undefined);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).not.toBeNull();
  });
});
