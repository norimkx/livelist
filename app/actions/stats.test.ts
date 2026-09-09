import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));
vi.mock("@/lib/session", () => ({ requireUserId: vi.fn(async () => "user-1") }));

import { prisma } from "@/lib/prisma";
import { PENDING_TICKET_STATUSES } from "@/lib/constants";
import { getDashboardStats } from "./stats";

type MockedPrismaEvent = {
  event: Record<"count" | "findMany", ReturnType<typeof vi.fn>>;
};

const mockPrisma = prisma as unknown as MockedPrismaEvent;

// "Today" is pinned to Aug 14 2026 (JST) for every test in this file so the
// year/week-window boundaries used by getDashboardStats are deterministic.
const NOW = new Date("2026-08-14T03:00:00Z"); // JST 2026-08-14 12:00

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function mockCounts(values: [number, number, number, number, number, number]) {
  for (const v of values) {
    mockPrisma.event.count.mockResolvedValueOnce(v as never);
  }
}

function mockFindManyCalls(allEvents: unknown[], upcomingEventsAll: unknown[]) {
  mockPrisma.event.findMany.mockResolvedValueOnce(allEvents as never).mockResolvedValueOnce(upcomingEventsAll as never);
}

describe("getDashboardStats — KPI/href invariants", () => {
  it("counts yearCount over the whole calendar year, not just past events, excluding non-normal eventStatus", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    // Call order in the source: pastPurchasedCount, yearCount, yearUpcomingCount, ...
    const yearCountArgs = mockPrisma.event.count.mock.calls[1][0];
    expect(yearCountArgs).toEqual({
      where: {
        userId: "user-1",
        ticketStatus: "PURCHASED",
        eventDate: { gte: new Date(Date.UTC(2026, 0, 1)), lt: new Date(Date.UTC(2027, 0, 1)) },
        eventStatus: null,
      },
    });
  });

  it("counts pendingTicketCount using the shared PENDING_TICKET_STATUSES constant, scoped to the current user, excluding cancelled/postponed", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    const pendingArgs = mockPrisma.event.count.mock.calls[3][0];
    expect(pendingArgs).toEqual({
      where: {
        userId: "user-1",
        ticketStatus: { in: PENDING_TICKET_STATUSES },
        OR: [{ eventStatus: null }, { eventStatus: "NOT_ATTENDED" }],
      },
    });
  });
});

describe("getDashboardStats — eventStatus exclusion in KPI queries", () => {
  it("excludes any eventStatus (including NOT_ATTENDED) from pastPurchasedCount (実績)", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    const args = mockPrisma.event.count.mock.calls[0][0];
    expect(args).toEqual({
      where: {
        userId: "user-1",
        ticketStatus: "PURCHASED",
        eventDate: { lt: new Date(Date.UTC(2026, 7, 14)) },
        eventStatus: null,
      },
    });
  });

  it("excludes cancelled/postponed but keeps NOT_ATTENDED in yearUpcomingCount", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    const args = mockPrisma.event.count.mock.calls[2][0];
    expect(args).toEqual({
      where: {
        userId: "user-1",
        ticketStatus: "PURCHASED",
        eventDate: { gte: new Date(Date.UTC(2026, 7, 14)), lt: new Date(Date.UTC(2027, 0, 1)) },
        OR: [{ eventStatus: null }, { eventStatus: "NOT_ATTENDED" }],
      },
    });
  });

  it("excludes cancelled/postponed but keeps NOT_ATTENDED in upcomingCount", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    const args = mockPrisma.event.count.mock.calls[4][0];
    expect(args).toEqual({
      where: {
        userId: "user-1",
        eventDate: { gte: new Date(Date.UTC(2026, 7, 14)) },
        OR: [{ eventStatus: null }, { eventStatus: "NOT_ATTENDED" }],
      },
    });
  });

  it("excludes cancelled/postponed but keeps NOT_ATTENDED in upcomingPurchasedCount", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    await getDashboardStats();

    const args = mockPrisma.event.count.mock.calls[5][0];
    expect(args).toEqual({
      where: {
        userId: "user-1",
        ticketStatus: "PURCHASED",
        eventDate: { gte: new Date(Date.UTC(2026, 7, 14)) },
        OR: [{ eventStatus: null }, { eventStatus: "NOT_ATTENDED" }],
      },
    });
  });
});

describe("getDashboardStats — upcomingEvents window/fallback", () => {
  it("uses the within-7-day list when it has at least 3 events", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const upcomingEventsAll = [
      { eventDate: new Date(Date.UTC(2026, 7, 15)) },
      { eventDate: new Date(Date.UTC(2026, 7, 16)) },
      { eventDate: new Date(Date.UTC(2026, 7, 17)) },
      { eventDate: new Date(Date.UTC(2026, 8, 1)) }, // outside the 7-day window
    ];
    mockFindManyCalls([], upcomingEventsAll);

    const stats = await getDashboardStats();

    expect(stats.upcomingEvents).toHaveLength(3);
  });

  it("falls back to the first 3 (unfiltered) events when fewer than 3 fall within the window", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const upcomingEventsAll = [
      { eventDate: new Date(Date.UTC(2026, 7, 15)) }, // within window
      { eventDate: new Date(Date.UTC(2026, 8, 1)) }, // outside window
      { eventDate: new Date(Date.UTC(2026, 8, 5)) }, // outside window
    ];
    mockFindManyCalls([], upcomingEventsAll);

    const stats = await getDashboardStats();

    expect(stats.upcomingEvents).toHaveLength(3);
    expect(stats.upcomingEvents).toEqual(upcomingEventsAll);
  });

  it("does not pad the fallback when fewer than 3 events exist in total", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const upcomingEventsAll = [{ eventDate: new Date(Date.UTC(2026, 8, 1)) }];
    mockFindManyCalls([], upcomingEventsAll);

    const stats = await getDashboardStats();

    expect(stats.upcomingEvents).toHaveLength(1);
  });
});

describe("getDashboardStats — totals and monthly buckets", () => {
  it("seeds all 12 months and all 4 ticket statuses + 3 event statuses at zero when there are no events", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    mockFindManyCalls([], []);

    const stats = await getDashboardStats();

    expect(stats.totalCount).toBe(0);
    expect(stats.uniqueVenueCount).toBe(0);
    expect(stats.monthlyStatusCountsByYear).toHaveLength(1);
    const [{ year, data }] = stats.monthlyStatusCountsByYear;
    expect(year).toBe(2026);
    expect(data).toHaveLength(12);
    for (const month of data) {
      expect(month.PURCHASED).toBe(0);
      expect(month.APPLIED).toBe(0);
      expect(month.NOT_PURCHASED).toBe(0);
      expect(month.LOST).toBe(0);
      expect(month.POSTPONED).toBe(0);
      expect(month.CANCELLED).toBe(0);
      expect(month.NOT_ATTENDED).toBe(0);
    }
  });

  it("derives totalCount, uniqueVenueCount, and per-year monthly buckets from allEvents", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const allEvents = [
      { eventDate: new Date(Date.UTC(2026, 0, 10)), venue: "A", ticketStatus: "PURCHASED" },
      { eventDate: new Date(Date.UTC(2026, 0, 20)), venue: "B", ticketStatus: "APPLIED" },
      { eventDate: new Date(Date.UTC(2025, 11, 31)), venue: "A", ticketStatus: "PURCHASED" },
    ];
    mockFindManyCalls(allEvents, []);

    const stats = await getDashboardStats();

    expect(stats.totalCount).toBe(3);
    expect(stats.uniqueVenueCount).toBe(2);

    const years = stats.monthlyStatusCountsByYear.map((y) => y.year);
    expect(years).toEqual([2025, 2026]);

    const y2026Jan = stats.monthlyStatusCountsByYear.find((y) => y.year === 2026)!.data[0];
    expect(y2026Jan.PURCHASED).toBe(1);
    expect(y2026Jan.APPLIED).toBe(1);

    const y2025Dec = stats.monthlyStatusCountsByYear.find((y) => y.year === 2025)!.data[11];
    expect(y2025Dec.PURCHASED).toBe(1);
  });

  it("buckets an event by eventStatus (not ticketStatus) when eventStatus is set, leaving null-eventStatus events on ticketStatus", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const allEvents = [
      { eventDate: new Date(Date.UTC(2026, 0, 10)), venue: "A", ticketStatus: "PURCHASED", eventStatus: "POSTPONED" },
      { eventDate: new Date(Date.UTC(2026, 0, 15)), venue: "B", ticketStatus: "APPLIED", eventStatus: null },
      { eventDate: new Date(Date.UTC(2026, 0, 20)), venue: "C", ticketStatus: "PURCHASED", eventStatus: "NOT_ATTENDED" },
    ];
    mockFindManyCalls(allEvents, []);

    const stats = await getDashboardStats();

    const jan = stats.monthlyStatusCountsByYear.find((y) => y.year === 2026)!.data[0];
    expect(jan.POSTPONED).toBe(1);
    expect(jan.PURCHASED).toBe(0); // eventStatus優先のためticketStatusには計上されない
    expect(jan.APPLIED).toBe(1); // eventStatusがnullなので従来通りticketStatusに計上
    expect(jan.NOT_ATTENDED).toBe(1);
  });
});

describe("getDashboardStats — unsettledAmount", () => {
  it("sums unsettled amounts only for PURCHASED events (including 不参加)", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const companions = [
      { id: "a", name: "A", reimbursed: true },
      { id: "b", name: "B", reimbursed: false },
    ];
    const allEvents = [
      // ticketCount 3 -> perPerson = ceil(9000/3) = 3000, unsettled count = 1 -> 3000
      {
        eventDate: new Date(Date.UTC(2026, 0, 10)),
        venue: "A",
        ticketStatus: "PURCHASED",
        totalAmount: 9000,
        ticketCount: 3,
        companions,
      },
      // Same shape but eventStatus NOT_ATTENDED (不参加) — still counted (money was spent, ticketStatus stays PURCHASED).
      {
        eventDate: new Date(Date.UTC(2026, 0, 20)),
        venue: "B",
        ticketStatus: "PURCHASED",
        eventStatus: "NOT_ATTENDED",
        totalAmount: 9000,
        ticketCount: 3,
        companions,
      },
      // APPLIED — excluded even though the fields are populated.
      {
        eventDate: new Date(Date.UTC(2026, 1, 1)),
        venue: "C",
        ticketStatus: "APPLIED",
        totalAmount: 9000,
        ticketCount: 3,
        companions,
      },
      // PURCHASED but ticketCount 1 (solo) — contributes 0.
      {
        eventDate: new Date(Date.UTC(2026, 1, 5)),
        venue: "D",
        ticketStatus: "PURCHASED",
        totalAmount: 5000,
        ticketCount: 1,
        companions: [],
      },
    ];
    mockFindManyCalls(allEvents, []);

    const stats = await getDashboardStats();

    expect(stats.unsettledAmount).toBe(6000);
  });

  it("is 0 when no events have money fields set", async () => {
    mockCounts([0, 0, 0, 0, 0, 0]);
    const allEvents = [
      { eventDate: new Date(Date.UTC(2026, 0, 10)), venue: "A", ticketStatus: "PURCHASED" },
    ];
    mockFindManyCalls(allEvents, []);

    const stats = await getDashboardStats();

    expect(stats.unsettledAmount).toBe(0);
  });
});
