import type { Event, TicketStatus } from "@prisma/client";

import { toJstMidnightUtc } from "@/lib/format";
import { PENDING_TICKET_STATUSES } from "@/lib/constants";

export const ALL_VALUE = "__all__";
export const PENDING_STATUS = "PENDING";

export type SortOrder = "date-desc" | "date-asc";

export type EventFilterState = {
  query: string;
  year: string;
  month: string;
  venue: string;
  ticketStatus: string;
  upcomingOnly: boolean;
};

export function filterEvents(
  events: Event[],
  filters: EventFilterState,
  today: Date = toJstMidnightUtc(new Date())
): Event[] {
  const q = filters.query.trim().toLowerCase();
  return events.filter((e) => {
    if (q) {
      const matches = e.title.toLowerCase().includes(q) || e.venue.toLowerCase().includes(q);
      if (!matches) return false;
    }
    const d = new Date(e.eventDate);
    if (filters.year !== ALL_VALUE && d.getUTCFullYear() !== Number(filters.year)) return false;
    if (filters.month !== ALL_VALUE && d.getUTCMonth() + 1 !== Number(filters.month)) return false;
    if (filters.venue !== ALL_VALUE && e.venue !== filters.venue) return false;
    if (filters.ticketStatus === PENDING_STATUS) {
      if (!PENDING_TICKET_STATUSES.includes(e.ticketStatus)) return false;
    } else if (filters.ticketStatus !== ALL_VALUE && e.ticketStatus !== (filters.ticketStatus as TicketStatus)) {
      return false;
    }
    if (filters.upcomingOnly && d < today) return false;
    return true;
  });
}

export function compareEvents(a: Event, b: Event, sort: SortOrder): number {
  const dateDiff = new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
  if (dateDiff !== 0) return sort === "date-asc" ? dateDiff : -dateDiff;

  // Same-day events: order by start time too, direction-matched with the
  // date sort. Events without a start time always sort last within the day.
  if (a.startTime === b.startTime) return 0;
  if (a.startTime === null) return 1;
  if (b.startTime === null) return -1;
  const timeDiff = a.startTime < b.startTime ? -1 : 1;
  return sort === "date-asc" ? timeDiff : -timeDiff;
}

export function sortEvents(events: Event[], sort: SortOrder): Event[] {
  return [...events].sort((a, b) => compareEvents(a, b, sort));
}
