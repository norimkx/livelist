import type { Event, EventStatus } from "@prisma/client";

import { companionAmounts, parseCompanions } from "@/lib/format";

export type SettlementRow = {
  eventId: string;
  companionId: string;
  eventDate: Date;
  startTime: string | null;
  title: string;
  eventStatus: EventStatus | null;
  companionName: string;
  amount: number | null;
  reimbursed: boolean;
};

/** One row per (event, companion) pair; events with no companions contribute no rows. */
export function buildSettlementRows(events: Event[]): SettlementRow[] {
  return events.flatMap((event) => {
    const companions = parseCompanions(event.companions);
    const amounts = companionAmounts(event.totalAmount, event.ticketCount, companions);
    return companions.map((companion, i) => ({
      eventId: event.id,
      companionId: companion.id,
      eventDate: event.eventDate,
      startTime: event.startTime,
      title: event.title,
      eventStatus: event.eventStatus,
      companionName: companion.name,
      amount: amounts[i],
      reimbursed: companion.reimbursed,
    }));
  });
}

export type SettlementFilter = "ALL" | "UNSETTLED" | "SETTLED";

export function filterSettlementRows(rows: SettlementRow[], filter: SettlementFilter): SettlementRow[] {
  if (filter === "ALL") return rows;
  const wantReimbursed = filter === "SETTLED";
  return rows.filter((row) => row.reimbursed === wantReimbursed);
}
