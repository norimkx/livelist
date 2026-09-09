import type { EventStatus, TicketStatus } from "@prisma/client";

import { EVENT_STATUS_OPTIONS, TICKET_STATUS_OPTIONS } from "@/lib/constants";

// Shared by app/actions/stats.ts and components/dashboard/monthly-status-chart-card.tsx.
// Kept out of stats.ts because that file has a "use server" directive, under
// which every export must be an async Server Action — a plain sync helper
// like emptyMonthlyStatusCounts can't live there.
export type MonthlyStatusCounts = { month: string } & Record<TicketStatus, number> & Record<EventStatus, number>;

export function emptyMonthlyStatusCounts(month: number): MonthlyStatusCounts {
  const base = { month: `${month}月` } as MonthlyStatusCounts;
  for (const { value } of TICKET_STATUS_OPTIONS) {
    base[value] = 0;
  }
  for (const { value } of EVENT_STATUS_OPTIONS) {
    base[value] = 0;
  }
  return base;
}
