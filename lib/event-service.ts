import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { eventFormSchema, type EventFormInput, type EventFormValues } from "@/lib/validation";

/**
 * Session-agnostic event operations, scoped by an explicit `userId`. Shared by
 * the Server Actions in app/actions/events.ts (userId from the session cookie)
 * and the AI-facing API in lib/api/ (userId from a bearer token), so both go
 * through the same validation and the same `{id, userId}` ownership scoping.
 * Callers are responsible for authenticating `userId` first.
 */

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function toFieldErrors(error: unknown): Record<string, string> | undefined {
  if (typeof error === "object" && error !== null && "flatten" in error) {
    // zod error
    const flat = (error as { flatten: () => { fieldErrors: Record<string, string[]> } }).flatten();
    const out: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flat.fieldErrors)) {
      if (messages && messages.length > 0) out[key] = messages[0];
    }
    return out;
  }
  return undefined;
}

function toEventData(data: EventFormValues) {
  return {
    title: data.title,
    eventDate: data.eventDate,
    openTime: data.openTime,
    startTime: data.startTime,
    endTime: data.endTime,
    isOvernightEnd: data.isOvernightEnd,
    venue: data.venue,
    ticketStatus: data.ticketStatus,
    eventStatus: data.eventStatus,
    totalAmount: data.totalAmount,
    ticketCount: data.ticketCount,
    companions: data.companions as Prisma.InputJsonValue,
    links: data.links as Prisma.InputJsonValue,
    memo: data.memo,
  };
}

function revalidateEventPages() {
  revalidatePath("/");
  revalidatePath("/events");
}

export async function createEventForUser(
  userId: string,
  input: EventFormInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  try {
    const event = await prisma.event.create({
      data: { userId, ...toEventData(parsed.data) },
      select: { id: true },
    });
    revalidateEventPages();
    return { ok: true, data: { id: event.id } };
  } catch {
    return { ok: false, error: "イベントの作成に失敗しました" };
  }
}

export async function updateEventForUser(
  userId: string,
  id: string,
  input: EventFormInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  try {
    const result = await prisma.event.updateMany({
      where: { id, userId },
      data: toEventData(parsed.data),
    });
    if (result.count === 0) {
      return { ok: false, error: "イベントが見つかりません" };
    }
    revalidateEventPages();
    return { ok: true, data: { id } };
  } catch {
    return { ok: false, error: "イベントの更新に失敗しました" };
  }
}

export async function deleteEventForUser(userId: string, id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const result = await prisma.event.deleteMany({ where: { id, userId } });
    if (result.count === 0) {
      return { ok: false, error: "イベントが見つかりません" };
    }
    revalidateEventPages();
    return { ok: true, data: { id } };
  } catch {
    return { ok: false, error: "イベントの削除に失敗しました" };
  }
}

export async function getEventForUser(userId: string, id: string) {
  return prisma.event.findFirst({ where: { id, userId } });
}

export async function listVenuesForUser(userId: string): Promise<string[]> {
  const rows = await prisma.event.findMany({
    where: { userId },
    select: { venue: true },
    distinct: ["venue"],
    orderBy: { eventDate: "desc" },
    take: 200,
  });
  return rows.map((r) => r.venue);
}

export type EventListFilters = {
  query?: string;
  year?: number;
  month?: number;
  /** Inclusive lower bound on eventDate (a JST-midnight UTC date). Ignored if `year` is set. */
  from?: Date;
  /** Inclusive upper bound on eventDate (a JST-midnight UTC date). Ignored if `year` is set. */
  to?: Date;
  venue?: string;
  ticketStatus?: Prisma.EventWhereInput["ticketStatus"];
  eventStatus?: Prisma.EventWhereInput["eventStatus"];
  sort?: "date-desc" | "date-asc";
  /** Max rows returned, applied after the free-text `query` filter. */
  limit?: number;
};

export async function listEventsForUser(userId: string, filters: EventListFilters = {}) {
  const where: Prisma.EventWhereInput = { userId };

  if (filters.venue) {
    where.venue = filters.venue;
  }

  if (filters.ticketStatus) {
    where.ticketStatus = filters.ticketStatus;
  }

  // eventStatus: null is a meaningful filter value (not "unspecified"), unlike
  // ticketStatus above, so this must check !== undefined rather than truthy.
  if (filters.eventStatus !== undefined) {
    where.eventStatus = filters.eventStatus;
  }

  if (filters.year) {
    const start = new Date(Date.UTC(filters.year, filters.month ? filters.month - 1 : 0, 1));
    const end = filters.month
      ? new Date(Date.UTC(filters.year, filters.month, 1))
      : new Date(Date.UTC(filters.year + 1, 0, 1));
    where.eventDate = { gte: start, lt: end };
  } else if (filters.from || filters.to) {
    where.eventDate = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { eventDate: filters.sort === "date-asc" ? "asc" : "desc" },
  });

  const q = filters.query?.trim().toLowerCase();
  const filtered = q
    ? events.filter((e) => e.title.toLowerCase().includes(q) || e.venue.toLowerCase().includes(q))
    : events;

  return filters.limit !== undefined ? filtered.slice(0, filters.limit) : filtered;
}
