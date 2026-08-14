import { format } from "date-fns";
import { ja } from "date-fns/locale";
import type { Event } from "@prisma/client";

const TIME_ZONE = "Asia/Tokyo";

/**
 * Normalizes an arbitrary instant to UTC-midnight of its JST calendar day, so
 * the write side matches the "UTC-midnight represents a JST calendar day"
 * invariant the rest of this module relies on. Uses Intl instead of a fixed
 * +9h offset so it's correct regardless of the process's own local timezone
 * (e.g. a server running in UTC vs. a dev machine running in JST).
 */
export function toJstMidnightUtc(date: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = Number(parts.find((p) => p.type === "year")!.value);
  const m = Number(parts.find((p) => p.type === "month")!.value);
  const d = Number(parts.find((p) => p.type === "day")!.value);
  return new Date(Date.UTC(y, m - 1, d));
}

/** eventDate is stored as a UTC-midnight date representing a JST calendar day. */
export function formatEventDateOnly(event: Pick<Event, "eventDate">): string {
  const d = new Date(event.eventDate);
  return format(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), "yyyy/M/d(E)", {
    locale: ja,
  });
}

/** Short M/d(E) form (no year) — used where space is tight, e.g. mobile lists and exported images. */
export function formatEventMonthDay(event: Pick<Event, "eventDate">): string {
  const d = new Date(event.eventDate);
  return format(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), "M/d(E)", {
    locale: ja,
  });
}

export function formatEventDate(event: Pick<Event, "eventDate" | "startTime" | "openTime">): string {
  const dateStr = formatEventDateOnly(event);
  const timeStr = event.startTime ?? event.openTime;
  return timeStr ? `${dateStr} ${timeStr}` : dateStr;
}

export function eventDateOnly(event: Pick<Event, "eventDate">): Date {
  const d = new Date(event.eventDate);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function formatYen(amount: number): string {
  return new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(amount);
}

/** Rounds up so a bulk-ticket collector never comes up short when splitting totalAmount across ticketCount people. */
export function perPersonAmount(totalAmount: number | null, ticketCount: number | null): number | null {
  if (!totalAmount || !ticketCount) return null;
  return Math.ceil(totalAmount / ticketCount);
}
