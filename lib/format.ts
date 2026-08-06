import { format } from "date-fns";
import { ja } from "date-fns/locale";
import type { Event } from "@prisma/client";

/** eventDate is stored as a UTC-midnight date representing a JST calendar day. */
export function formatEventDate(event: Pick<Event, "eventDate" | "startTime" | "openTime">): string {
  const d = new Date(event.eventDate);
  const dateStr = format(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), "yyyy/M/d(E)", {
    locale: ja,
  });
  const timeStr = event.startTime ?? event.openTime;
  return timeStr ? `${dateStr} ${timeStr}` : dateStr;
}

export function eventDateOnly(event: Pick<Event, "eventDate">): Date {
  const d = new Date(event.eventDate);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
