import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import type { Event } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { EventFormInput } from "@/lib/validation";
import { apiCreateEvent, apiListEvents, apiUpdateEvent, mergeEventPatch, serializeEvent } from "./events";

const mockPrisma = prisma as unknown as {
  event: Record<"findMany" | "create" | "updateMany" | "findFirst", ReturnType<typeof vi.fn>>;
};

function storedEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: "ev-1",
    userId: "user-1",
    title: "既存ライブ",
    eventDate: new Date(Date.UTC(2026, 7, 14)),
    openTime: "17:00",
    startTime: "18:00",
    endTime: "20:00",
    isOvernightEnd: false,
    venue: "Zepp Haneda",
    ticketStatus: "PURCHASED",
    eventStatus: null,
    totalAmount: 16000,
    ticketCount: 2,
    companions: [{ id: "c1", name: "友人A", reimbursed: true, amountOverride: null }],
    links: [{ id: "l1", url: "https://example.com", label: "公式" }],
    memo: "メモ",
    createdAt: new Date("2026-07-01T00:00:00Z"),
    updatedAt: new Date("2026-07-02T00:00:00Z"),
    ...overrides,
  };
}

const base: EventFormInput = {
  title: "",
  eventDate: new Date(NaN),
  venue: "",
  companions: [],
  links: [],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("serializeEvent", () => {
  it("renders eventDate as the JST calendar date (its UTC Y/M/D), without timezone conversion", () => {
    const out = serializeEvent(storedEvent({ eventDate: new Date(Date.UTC(2026, 0, 1)) }));
    expect(out.eventDate).toBe("2026-01-01");
    expect(out.companions).toEqual([{ id: "c1", name: "友人A", reimbursed: true, amountOverride: null }]);
    expect(out).not.toHaveProperty("userId");
  });

  it("includes the absolute edit page URL built from WEBAUTHN_ORIGIN", () => {
    vi.stubEnv("WEBAUTHN_ORIGIN", "https://livelist.example.com");
    try {
      const out = serializeEvent(storedEvent({ id: "evt-42" }));
      expect(out.editUrl).toBe("https://livelist.example.com/events/evt-42");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("mergeEventPatch", () => {
  it("parses a YYYY-MM-DD eventDate as UTC midnight of that day", () => {
    const r = mergeEventPatch(base, { title: "a", venue: "b", eventDate: "2026-12-31" });
    expect(r.ok && r.input.eventDate).toEqual(new Date(Date.UTC(2026, 11, 31)));
  });

  it("infers isOvernightEnd from start/end times when not given", () => {
    const r = mergeEventPatch(base, { startTime: "23:00", endTime: "04:00" });
    expect(r.ok && r.input.isOvernightEnd).toBe(true);
    const r2 = mergeEventPatch({ ...base, isOvernightEnd: true }, { startTime: "18:00", endTime: "20:00" });
    expect(r2.ok && r2.input.isOvernightEnd).toBe(false);
  });

  it("respects an explicit isOvernightEnd, and leaves it alone when times aren't patched", () => {
    const r = mergeEventPatch(base, { startTime: "23:00", endTime: "04:00", isOvernightEnd: false });
    expect(r.ok && r.input.isOvernightEnd).toBe(false);
    const r2 = mergeEventPatch({ ...base, startTime: "23:00", endTime: "04:00", isOvernightEnd: true }, { memo: "x" });
    expect(r2.ok && r2.input.isOvernightEnd).toBe(true);
  });

  it("sets ticketCount to 1 when only totalAmount is given, like the form", () => {
    const r = mergeEventPatch(base, { totalAmount: 9000 });
    expect(r.ok && r.input.ticketCount).toBe(1);
  });

  it("keeps totalAmount 0 (free event) and still auto-fills ticketCount", () => {
    const r = mergeEventPatch(base, { totalAmount: 0 });
    expect(r.ok && r.input.totalAmount).toBe(0);
    expect(r.ok && r.input.ticketCount).toBe(1);
  });

  it("pads companions to ticketCount - 1 and generates missing ids", () => {
    const r = mergeEventPatch(base, { ticketCount: 3, companions: [{ name: "友人A" }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const companions = r.input.companions!;
    expect(companions).toHaveLength(2);
    expect(companions[0]).toMatchObject({ name: "友人A", reimbursed: false, amountOverride: null });
    expect(companions[0].id).toEqual(expect.any(String));
    expect(companions[1]).toMatchObject({ name: "" });
  });

  it("rejects explicitly passed companions that exceed ticketCount - 1 instead of silently dropping them", () => {
    const r = mergeEventPatch(base, { ticketCount: 2, companions: [{ name: "A" }, { name: "B" }] });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fieldErrors.companions).toBeDefined();
  });

  it("generates ids for links without one", () => {
    const r = mergeEventPatch(base, { links: [{ url: "https://example.com", label: "公式" }] });
    expect(r.ok && r.input.links![0].id).toEqual(expect.any(String));
  });
});

describe("apiCreateEvent", () => {
  it("rejects unknown fields so a typo isn't silently ignored", async () => {
    const r = await apiCreateEvent("user-1", { title: "a", eventDate: "2026-08-14", venue: "b", venu: "x" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(400);
    expect(Object.values(r.fieldErrors ?? {}).join()).toContain("venu");
    expect(mockPrisma.event.create).not.toHaveBeenCalled();
  });

  it.each(["2026-02-30", "2026-02-29", "2026-13-01"])("rejects the nonexistent date %s instead of rolling it over", async (eventDate) => {
    const r = await apiCreateEvent("user-1", { title: "a", eventDate, venue: "b" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fieldErrors?.eventDate).toBe("存在しない日付です");
  });

  it("rejects a non-YYYY-MM-DD eventDate", async () => {
    const r = await apiCreateEvent("user-1", { title: "a", eventDate: "2026/08/14", venue: "b" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fieldErrors?.eventDate).toBeDefined();
  });

  it("reports eventFormSchema content errors as 400 with fieldErrors", async () => {
    const r = await apiCreateEvent("user-1", { title: "  ", eventDate: "2026-08-14", venue: "b" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(400);
    expect(r.fieldErrors?.title).toBe("タイトルを入力してください");
  });

  it("creates scoped to the user and returns the stored event serialized", async () => {
    mockPrisma.event.create.mockResolvedValueOnce({ id: "new-id" } as never);
    mockPrisma.event.findFirst.mockResolvedValueOnce(storedEvent({ id: "new-id" }) as never);

    const r = await apiCreateEvent("user-1", { title: "新ライブ", eventDate: "2026-08-14", venue: "武道館" });

    expect(r.ok).toBe(true);
    const data = mockPrisma.event.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "user-1", title: "新ライブ", venue: "武道館", ticketStatus: "NOT_PURCHASED" });
    expect(data.eventDate).toEqual(new Date(Date.UTC(2026, 7, 14)));
    expect(mockPrisma.event.findFirst).toHaveBeenCalledWith({ where: { id: "new-id", userId: "user-1" } });
  });
});

describe("apiUpdateEvent", () => {
  it("returns 404 for an event the user doesn't own, without writing", async () => {
    mockPrisma.event.findFirst.mockResolvedValueOnce(null as never);
    const r = await apiUpdateEvent("user-1", "someone-elses", { memo: "x" });
    expect(r).toEqual({ ok: false, status: 404, error: "イベントが見つかりません" });
    expect(mockPrisma.event.findFirst).toHaveBeenCalledWith({ where: { id: "someone-elses", userId: "user-1" } });
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled();
  });

  it("applies a partial patch, keeping every omitted field as stored", async () => {
    const existing = storedEvent();
    mockPrisma.event.findFirst
      .mockResolvedValueOnce(existing as never)
      .mockResolvedValueOnce({ ...existing, ticketStatus: "LOST" } as never);
    mockPrisma.event.updateMany.mockResolvedValueOnce({ count: 1 } as never);

    const r = await apiUpdateEvent("user-1", "ev-1", { ticketStatus: "LOST", memo: null });

    expect(r.ok).toBe(true);
    const call = mockPrisma.event.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: "ev-1", userId: "user-1" });
    expect(call.data).toMatchObject({
      title: "既存ライブ",
      eventDate: existing.eventDate,
      startTime: "18:00",
      venue: "Zepp Haneda",
      ticketStatus: "LOST",
      totalAmount: 16000,
      ticketCount: 2,
      companions: [{ id: "c1", name: "友人A", reimbursed: true, amountOverride: null }],
      links: [{ id: "l1", url: "https://example.com", label: "公式" }],
      memo: null,
    });
  });
});

describe("apiListEvents", () => {
  it("maps from/to/eventStatus=NONE onto the scoped query and defaults to ascending", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([storedEvent()] as never);

    const r = await apiListEvents("user-1", { from: "2026-08-01", to: "2026-08-31", eventStatus: "NONE", limit: "10" });

    expect(r.ok).toBe(true);
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        eventStatus: null,
        eventDate: { gte: new Date(Date.UTC(2026, 7, 1)), lte: new Date(Date.UTC(2026, 7, 31)) },
      },
      orderBy: { eventDate: "asc" },
    });
    if (r.ok) expect(r.data.events[0].eventDate).toBe("2026-08-14");
  });

  it("applies limit after the free-text query filter", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([
      storedEvent({ id: "1", title: "other" }),
      storedEvent({ id: "2", title: "Target A" }),
      storedEvent({ id: "3", title: "target B" }),
    ] as never);
    const r = await apiListEvents("user-1", { query: "TARGET", limit: 1 });
    expect(r.ok && r.data.events.map((e) => e.id)).toEqual(["2"]);
  });

  it("rejects unknown params", async () => {
    const r = await apiListEvents("user-1", { year: "2026" });
    expect(r.ok).toBe(false);
  });
});
