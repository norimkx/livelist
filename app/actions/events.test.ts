import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      count: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { createEvent, deleteEvent, getEvent, listEvents, listVenueSuggestions, updateEvent } from "./events";

type MockedPrismaEvent = {
  event: Record<"count" | "findMany" | "create" | "update" | "delete" | "findUnique", ReturnType<typeof vi.fn>>;
};

const mockPrisma = prisma as unknown as MockedPrismaEvent;
const mockRevalidatePath = vi.mocked(revalidatePath);

const validInput = {
  title: "テストライブ",
  eventDate: new Date("2026-08-14"),
  venue: "Zepp Tokyo",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createEvent", () => {
  it("returns a validation error without touching prisma when input is invalid", async () => {
    const result = await createEvent({ ...validInput, title: "" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("入力内容を確認してください");
    expect(result.fieldErrors?.title).toBe("タイトルを入力してください");
    expect(mockPrisma.event.create).not.toHaveBeenCalled();
  });

  it("creates the event and revalidates on success", async () => {
    mockPrisma.event.create.mockResolvedValueOnce({ id: "new-id" } as never);

    const result = await createEvent(validInput);

    expect(result).toEqual({ ok: true, data: { id: "new-id" } });
    expect(mockPrisma.event.create).toHaveBeenCalledWith({
      data: {
        title: "テストライブ",
        eventDate: expect.any(Date),
        openTime: null,
        startTime: null,
        endTime: null,
        isOvernightEnd: false,
        venue: "Zepp Tokyo",
        ticketStatus: "NOT_PURCHASED",
        totalAmount: null,
        ticketCount: null,
        companions: [],
        links: [],
        memo: null,
      },
      select: { id: true },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/events");
  });

  it("passes totalAmount/ticketCount/companions/links through verbatim", async () => {
    mockPrisma.event.create.mockResolvedValueOnce({ id: "new-id" } as never);

    const companions = [{ id: "c1", name: "山田太郎", reimbursed: true, amountOverride: null }];
    const links = [{ id: "l1", url: "https://example.com", label: "HP" }];

    await createEvent({ ...validInput, totalAmount: 12000, ticketCount: 3, companions, links });

    expect(mockPrisma.event.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          totalAmount: 12000,
          ticketCount: 3,
          companions,
          links,
        }),
      })
    );
  });

  it("returns a Japanese error and skips revalidation when prisma throws", async () => {
    mockPrisma.event.create.mockRejectedValueOnce(new Error("db down"));

    const result = await createEvent(validInput);

    expect(result).toEqual({ ok: false, error: "イベントの作成に失敗しました" });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});

describe("updateEvent", () => {
  it("returns a validation error without touching prisma when input is invalid", async () => {
    const result = await updateEvent("evt-1", { ...validInput, venue: "" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors?.venue).toBe("会場を入力してください");
    expect(mockPrisma.event.update).not.toHaveBeenCalled();
  });

  it("updates the event and revalidates on success", async () => {
    mockPrisma.event.update.mockResolvedValueOnce({ id: "evt-1" } as never);

    const result = await updateEvent("evt-1", validInput);

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(mockPrisma.event.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "evt-1" }, select: { id: true } })
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/events");
  });

  it("returns a Japanese error and skips revalidation when prisma throws", async () => {
    mockPrisma.event.update.mockRejectedValueOnce(new Error("db down"));

    const result = await updateEvent("evt-1", validInput);

    expect(result).toEqual({ ok: false, error: "イベントの更新に失敗しました" });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});

describe("deleteEvent", () => {
  it("deletes the event and revalidates on success", async () => {
    mockPrisma.event.delete.mockResolvedValueOnce({ id: "evt-1" } as never);

    const result = await deleteEvent("evt-1");

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(mockPrisma.event.delete).toHaveBeenCalledWith({ where: { id: "evt-1" } });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/events");
  });

  it("returns a Japanese error and skips revalidation when prisma throws", async () => {
    mockPrisma.event.delete.mockRejectedValueOnce(new Error("db down"));

    const result = await deleteEvent("evt-1");

    expect(result).toEqual({ ok: false, error: "イベントの削除に失敗しました" });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});

describe("getEvent", () => {
  it("does not wrap the result in ActionResult and lets rejections propagate", async () => {
    mockPrisma.event.findUnique.mockRejectedValueOnce(new Error("db down"));
    await expect(getEvent("evt-1")).rejects.toThrow("db down");
  });

  it("returns the raw prisma result on success", async () => {
    mockPrisma.event.findUnique.mockResolvedValueOnce({ id: "evt-1" } as never);
    expect(await getEvent("evt-1")).toEqual({ id: "evt-1" });
  });
});

describe("listVenueSuggestions", () => {
  it("requests distinct venues ordered by date, capped at 200", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([{ venue: "A" }, { venue: "B" }] as never);

    const result = await listVenueSuggestions();

    expect(result).toEqual(["A", "B"]);
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      select: { venue: true },
      distinct: ["venue"],
      orderBy: { eventDate: "desc" },
      take: 200,
    });
  });
});

describe("listEvents", () => {
  it("uses an empty where clause and defaults to date-desc when no filters given", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([] as never);
    await listEvents();
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({ where: {}, orderBy: { eventDate: "desc" } });
  });

  it("builds a whole-year UTC range when only year is given", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([] as never);
    await listEvents({ year: 2026 });
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: { eventDate: { gte: new Date(Date.UTC(2026, 0, 1)), lt: new Date(Date.UTC(2027, 0, 1)) } },
      orderBy: { eventDate: "desc" },
    });
  });

  it("builds a single-month UTC range when year and month are given, including a December rollover", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([] as never);
    await listEvents({ year: 2026, month: 12 });
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: { eventDate: { gte: new Date(Date.UTC(2026, 11, 1)), lt: new Date(Date.UTC(2027, 0, 1)) } },
      orderBy: { eventDate: "desc" },
    });
  });

  it("passes venue and ticketStatus through verbatim", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([] as never);
    await listEvents({ venue: "Zepp", ticketStatus: "PURCHASED" });
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({
      where: { venue: "Zepp", ticketStatus: "PURCHASED" },
      orderBy: { eventDate: "desc" },
    });
  });

  it("sorts date-asc only when explicitly requested", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([] as never);
    await listEvents({ sort: "date-asc" });
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({ where: {}, orderBy: { eventDate: "asc" } });
  });

  it("filters by query client-side after fetching, without pushing it into the where clause", async () => {
    mockPrisma.event.findMany.mockResolvedValueOnce([
      { title: "Rock Show", venue: "Budokan" },
      { title: "Jazz Night", venue: "Blue Note" },
    ] as never);

    const result = await listEvents({ query: "ROCK" });

    expect(mockPrisma.event.findMany).toHaveBeenCalledWith({ where: {}, orderBy: { eventDate: "desc" } });
    expect(result).toEqual([{ title: "Rock Show", venue: "Budokan" }]);
  });
});
