import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireUserId: vi.fn(async () => "user-1") }));

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { toggleCompanionReimbursed } from "./settlements";

type MockedPrismaEvent = {
  event: Record<"findFirst" | "updateMany", ReturnType<typeof vi.fn>>;
};

const mockPrisma = prisma as unknown as MockedPrismaEvent;
const mockRevalidatePath = vi.mocked(revalidatePath);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("toggleCompanionReimbursed", () => {
  it("returns an error and skips update when the event doesn't exist or isn't owned by the current user", async () => {
    mockPrisma.event.findFirst.mockResolvedValueOnce(null);

    const result = await toggleCompanionReimbursed("evt-1", "c1", true);

    expect(result).toEqual({ ok: false, error: "対象のライブ記録が見つかりません" });
    expect(mockPrisma.event.findFirst).toHaveBeenCalledWith({
      where: { id: "evt-1", userId: "user-1" },
      select: { companions: true },
    });
    expect(mockPrisma.event.updateMany).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("flips only the matching companion's reimbursed flag and revalidates", async () => {
    mockPrisma.event.findFirst.mockResolvedValueOnce({
      companions: [
        { id: "c1", name: "山田太郎", reimbursed: false },
        { id: "c2", name: "鈴木花子", reimbursed: false },
      ],
    } as never);
    mockPrisma.event.updateMany.mockResolvedValueOnce({ count: 1 } as never);

    const result = await toggleCompanionReimbursed("evt-1", "c1", true);

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "evt-1", userId: "user-1" },
      data: {
        companions: [
          { id: "c1", name: "山田太郎", reimbursed: true, amountOverride: null },
          { id: "c2", name: "鈴木花子", reimbursed: false, amountOverride: null },
        ],
      },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/events");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/settlements");
  });

  it("preserves a companion's amountOverride when toggling reimbursed", async () => {
    mockPrisma.event.findFirst.mockResolvedValueOnce({
      companions: [{ id: "c1", name: "鈴木花子", reimbursed: false, amountOverride: 7590 }],
    } as never);
    mockPrisma.event.updateMany.mockResolvedValueOnce({ count: 1 } as never);

    await toggleCompanionReimbursed("evt-1", "c1", true);

    expect(mockPrisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: "evt-1", userId: "user-1" },
      data: {
        companions: [{ id: "c1", name: "鈴木花子", reimbursed: true, amountOverride: 7590 }],
      },
    });
  });

  it("returns a Japanese error and skips revalidation when prisma throws", async () => {
    mockPrisma.event.findFirst.mockRejectedValueOnce(new Error("db down"));

    const result = await toggleCompanionReimbursed("evt-1", "c1", true);

    expect(result).toEqual({ ok: false, error: "精算状況の更新に失敗しました" });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
