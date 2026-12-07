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
  if (totalAmount == null || !ticketCount) return null;
  return Math.ceil(totalAmount / ticketCount);
}

export type Companion = { id: string; name: string; reimbursed: boolean; amountOverride: number | null };

/** Defensively parses the raw Prisma Json value, dropping any malformed entries. */
export function parseCompanions(json: unknown): Companion[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string" || typeof obj.name !== "string") return [];
    const amountOverride = typeof obj.amountOverride === "number" && Number.isFinite(obj.amountOverride)
      ? obj.amountOverride
      : null;
    return [{ id: obj.id, name: obj.name, reimbursed: obj.reimbursed === true, amountOverride }];
  });
}

/**
 * Companion rows are auto-generated from ticketCount (one slot per person
 * besides the ticket holder), so this resizes the array to match whenever
 * ticketCount changes — padding with blank rows when growing, truncating
 * from the end (preserving earlier rows' names/reimbursed state) when
 * shrinking. ticketCount < 2 (including unset) collapses to no rows.
 */
export function syncCompanionsToTicketCount(companions: Companion[], ticketCount: number | null): Companion[] {
  const target = ticketCount && ticketCount >= 2 ? ticketCount - 1 : 0;
  if (companions.length === target) return companions;
  if (companions.length > target) return companions.slice(0, target);
  const padding = Array.from({ length: target - companions.length }, () => ({
    id: crypto.randomUUID(),
    name: "",
    reimbursed: false,
    amountOverride: null,
  }));
  return [...companions, ...padding];
}

/**
 * What self (the ticket holder) pays out of pocket: totalAmount minus all
 * companions' overridden amounts, split evenly (rounded up) across self and
 * any non-overridden companions. This is also the fallback amount
 * companionAmounts() assigns to a companion with no override, so the total
 * always reconciles with totalAmount.
 */
export function selfAmount(
  totalAmount: number | null,
  ticketCount: number | null,
  companions: Companion[]
): number | null {
  if (totalAmount == null || !ticketCount) return null;
  const overriddenSum = companions.reduce((sum, c) => sum + (c.amountOverride ?? 0), 0);
  const overriddenCount = companions.filter((c) => c.amountOverride != null).length;
  const remainingCount = ticketCount - overriddenCount; // self + non-overridden companions
  return remainingCount > 0 ? Math.ceil((totalAmount - overriddenSum) / remainingCount) : null;
}

/**
 * Each companion's settlement amount, in the same order as `companions`. A
 * companion with an explicit amountOverride uses that value; everyone else
 * falls back to selfAmount().
 */
export function companionAmounts(
  totalAmount: number | null,
  ticketCount: number | null,
  companions: Companion[]
): (number | null)[] {
  if (totalAmount == null || !ticketCount) return companions.map(() => null);
  const fallback = selfAmount(totalAmount, ticketCount, companions);
  return companions.map((c) => c.amountOverride ?? fallback);
}

/** Total yen still owed to the ticket holder for this event's bulk purchase. */
export function unsettledAmount(
  totalAmount: number | null,
  ticketCount: number | null,
  companions: Companion[]
): number {
  const amounts = companionAmounts(totalAmount, ticketCount, companions);
  return companions.reduce((sum, c, i) => (c.reimbursed ? sum : sum + (amounts[i] ?? 0)), 0);
}
