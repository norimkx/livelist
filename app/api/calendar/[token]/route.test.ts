import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn() }, event: { findMany: vi.fn(async () => []) } },
}));
vi.mock("@/lib/discord-notify", () => ({ notifyDiscord: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { notifyDiscord } from "@/lib/discord-notify";
import { resetRateLimitsForTests } from "@/lib/rate-limit-policies";
import { GET } from "./route";

const mockFindUser = prisma.user.findUnique as unknown as ReturnType<typeof vi.fn>;

function get(token: string, ip = "203.0.113.5") {
  return GET(new Request(`http://localhost/api/calendar/${token}.ics`, { headers: { "x-real-ip": ip } }), {
    params: Promise.resolve({ token: `${token}.ics` }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitsForTests();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("GET /api/calendar/[token].ics rate limits", () => {
  it("blocks an IP after 20 unknown tokens, before querying the DB", async () => {
    mockFindUser.mockResolvedValue(null);
    for (let i = 0; i < 20; i++) expect((await get(`guess${i}`)).status).toBe(404);
    expect(notifyDiscord).toHaveBeenCalledTimes(1);
    mockFindUser.mockClear();

    const res = await get("guess20");
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).not.toBeNull();
    expect(mockFindUser).not.toHaveBeenCalled();
  });

  it("serves a valid feed up to 120 times an hour", async () => {
    mockFindUser.mockResolvedValue({ id: "user-1" });
    for (let i = 0; i < 120; i++) expect((await get("valid")).status).toBe(200);
    expect((await get("valid")).status).toBe(429);
  });
});
