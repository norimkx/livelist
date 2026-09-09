"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { eventFormSchema, type EventFormInput } from "@/lib/validation";
import type { Prisma } from "@prisma/client";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function toFieldErrors(error: unknown): Record<string, string> | undefined {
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

export async function createEvent(input: EventFormInput): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  const data = parsed.data;
  try {
    const event = await prisma.event.create({
      data: {
        userId,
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
      },
      select: { id: true },
    });
    revalidatePath("/");
    revalidatePath("/events");
    return { ok: true, data: { id: event.id } };
  } catch (e) {
    return { ok: false, error: "イベントの作成に失敗しました" };
  }
}

export async function updateEvent(
  id: string,
  input: EventFormInput
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  const data = parsed.data;
  try {
    const result = await prisma.event.updateMany({
      where: { id, userId },
      data: {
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
      },
    });
    if (result.count === 0) {
      return { ok: false, error: "イベントが見つかりません" };
    }
    revalidatePath("/");
    revalidatePath("/events");
    return { ok: true, data: { id } };
  } catch (e) {
    return { ok: false, error: "イベントの更新に失敗しました" };
  }
}

export async function deleteEvent(id: string): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  try {
    const result = await prisma.event.deleteMany({ where: { id, userId } });
    if (result.count === 0) {
      return { ok: false, error: "イベントが見つかりません" };
    }
    revalidatePath("/");
    revalidatePath("/events");
    return { ok: true, data: { id } };
  } catch (e) {
    return { ok: false, error: "イベントの削除に失敗しました" };
  }
}

export async function getEvent(id: string) {
  const userId = await requireUserId();
  return prisma.event.findFirst({ where: { id, userId } });
}

export async function listVenueSuggestions(): Promise<string[]> {
  const userId = await requireUserId();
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
  venue?: string;
  ticketStatus?: Prisma.EventWhereInput["ticketStatus"];
  eventStatus?: Prisma.EventWhereInput["eventStatus"];
  sort?: "date-desc" | "date-asc";
};

export async function listEvents(filters: EventListFilters = {}) {
  const userId = await requireUserId();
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
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { eventDate: filters.sort === "date-asc" ? "asc" : "desc" },
  });

  const q = filters.query?.trim().toLowerCase();
  if (!q) return events;

  return events.filter((e) => {
    return e.title.toLowerCase().includes(q) || e.venue.toLowerCase().includes(q);
  });
}
