import { describe, it, expect } from "vitest";
import type { Event, TicketStatus } from "@prisma/client";

import { buildSettlementRows, filterSettlementRows, type SettlementRow } from "./settlements";

let seq = 0;
function makeEvent(overrides: Partial<Event> = {}): Event {
  seq += 1;
  return {
    id: `evt-${seq}`,
    userId: "user-1",
    title: "テストライブ",
    eventDate: new Date(Date.UTC(2026, 7, 14)),
    openTime: null,
    startTime: null,
    endTime: null,
    isOvernightEnd: false,
    venue: "Zepp Tokyo",
    ticketStatus: "PURCHASED" as TicketStatus,
    eventStatus: null,
    totalAmount: null,
    ticketCount: null,
    companions: [],
    links: [],
    memo: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeRow(overrides: Partial<SettlementRow> = {}): SettlementRow {
  return {
    eventId: "evt-1",
    companionId: "c-1",
    eventDate: new Date(Date.UTC(2026, 7, 14)),
    startTime: null,
    title: "テストライブ",
    eventStatus: null,
    companionName: "山田太郎",
    amount: 4000,
    reimbursed: false,
    ...overrides,
  };
}

describe("buildSettlementRows", () => {
  it("flattens multiple events with multiple companions into one row each", () => {
    const events = [
      makeEvent({
        id: "evt-1",
        totalAmount: 12000,
        ticketCount: 3,
        companions: [
          { id: "c1", name: "山田太郎", reimbursed: false },
          { id: "c2", name: "鈴木花子", reimbursed: true },
        ],
      }),
      makeEvent({
        id: "evt-2",
        totalAmount: 6000,
        ticketCount: 2,
        companions: [{ id: "c3", name: "佐藤次郎", reimbursed: false }],
      }),
    ];

    const rows = buildSettlementRows(events);

    expect(rows).toHaveLength(3);
    expect(rows.map((r) => [r.eventId, r.companionId, r.companionName, r.amount, r.reimbursed])).toEqual([
      ["evt-1", "c1", "山田太郎", 4000, false],
      ["evt-1", "c2", "鈴木花子", 4000, true],
      ["evt-2", "c3", "佐藤次郎", 3000, false],
    ]);
  });

  it("uses a companion's amountOverride and reconciles the rest against totalAmount", () => {
    const events = [
      makeEvent({
        id: "evt-1",
        totalAmount: 18480,
        ticketCount: 2,
        companions: [{ id: "c1", name: "鈴木花子", reimbursed: false, amountOverride: 7590 }],
      }),
      makeEvent({
        id: "evt-2",
        totalAmount: 30000,
        ticketCount: 4,
        companions: [
          { id: "c2", name: "A", reimbursed: false, amountOverride: 5000 },
          { id: "c3", name: "B", reimbursed: false },
          { id: "c4", name: "C", reimbursed: false },
        ],
      }),
    ];

    const rows = buildSettlementRows(events);

    expect(rows.map((r) => [r.companionId, r.amount])).toEqual([
      ["c1", 7590],
      ["c2", 5000],
      ["c3", Math.ceil((30000 - 5000) / 3)],
      ["c4", Math.ceil((30000 - 5000) / 3)],
    ]);
  });

  it("produces no rows for an event with no companions", () => {
    const events = [makeEvent({ companions: [] }), makeEvent({ companions: null })];
    expect(buildSettlementRows(events)).toEqual([]);
  });

  it("drops malformed companion entries via parseCompanions but keeps valid ones", () => {
    const events = [
      makeEvent({
        companions: [{ id: "c1", name: "山田太郎", reimbursed: false }, { garbage: true }, null],
      }),
    ];
    const rows = buildSettlementRows(events);
    expect(rows).toHaveLength(1);
    expect(rows[0].companionId).toBe("c1");
  });

  it("sets amount to null when totalAmount or ticketCount is missing", () => {
    const events = [
      makeEvent({
        totalAmount: null,
        ticketCount: 2,
        companions: [{ id: "c1", name: "山田太郎", reimbursed: false }],
      }),
      makeEvent({
        totalAmount: 5000,
        ticketCount: null,
        companions: [{ id: "c2", name: "鈴木花子", reimbursed: false }],
      }),
    ];
    const rows = buildSettlementRows(events);
    expect(rows.map((r) => r.amount)).toEqual([null, null]);
  });
});

describe("filterSettlementRows", () => {
  const rows = [makeRow({ companionId: "c1", reimbursed: false }), makeRow({ companionId: "c2", reimbursed: true })];

  it("ALL returns every row unchanged", () => {
    expect(filterSettlementRows(rows, "ALL")).toEqual(rows);
  });

  it("UNSETTLED keeps only unreimbursed rows", () => {
    expect(filterSettlementRows(rows, "UNSETTLED").map((r) => r.companionId)).toEqual(["c1"]);
  });

  it("SETTLED keeps only reimbursed rows", () => {
    expect(filterSettlementRows(rows, "SETTLED").map((r) => r.companionId)).toEqual(["c2"]);
  });

  it("returns an empty array for an empty input regardless of filter", () => {
    expect(filterSettlementRows([], "ALL")).toEqual([]);
    expect(filterSettlementRows([], "UNSETTLED")).toEqual([]);
    expect(filterSettlementRows([], "SETTLED")).toEqual([]);
  });
});
