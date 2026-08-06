"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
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
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  const data = parsed.data;
  try {
    const event = await prisma.event.create({
      data: {
        title: data.title,
        eventDate: data.eventDate,
        openTime: data.openTime,
        startTime: data.startTime,
        endTime: data.endTime,
        isOvernightEnd: data.isOvernightEnd,
        venue: data.venue,
        artists: data.artists,
        ticketStatus: data.ticketStatus,
        companions: data.companions,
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
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "入力内容を確認してください", fieldErrors: toFieldErrors(parsed.error) };
  }
  const data = parsed.data;
  try {
    const event = await prisma.event.update({
      where: { id },
      data: {
        title: data.title,
        eventDate: data.eventDate,
        openTime: data.openTime,
        startTime: data.startTime,
        endTime: data.endTime,
        isOvernightEnd: data.isOvernightEnd,
        venue: data.venue,
        artists: data.artists,
        ticketStatus: data.ticketStatus,
        companions: data.companions,
        memo: data.memo,
      },
      select: { id: true },
    });
    revalidatePath("/");
    revalidatePath("/events");
    return { ok: true, data: { id: event.id } };
  } catch (e) {
    return { ok: false, error: "イベントの更新に失敗しました" };
  }
}

export async function deleteEvent(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    await prisma.event.delete({ where: { id } });
    revalidatePath("/");
    revalidatePath("/events");
    return { ok: true, data: { id } };
  } catch (e) {
    return { ok: false, error: "イベントの削除に失敗しました" };
  }
}

export async function getEvent(id: string) {
  return prisma.event.findUnique({ where: { id } });
}

export async function listVenueSuggestions(): Promise<string[]> {
  const rows = await prisma.event.findMany({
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
  sort?: "date-desc" | "date-asc";
};

export async function listEvents(filters: EventListFilters = {}) {
  const where: Prisma.EventWhereInput = {};

  if (filters.venue) {
    where.venue = filters.venue;
  }

  if (filters.ticketStatus) {
    where.ticketStatus = filters.ticketStatus;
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

  // Free-text search spans title/venue/artists/companions, which mixes
  // scalar substring matches with array membership — simplest to filter
  // in-memory rather than express as one Prisma where-clause.
  const q = filters.query?.trim().toLowerCase();
  if (!q) return events;

  return events.filter((e) => {
    return (
      e.title.toLowerCase().includes(q) ||
      e.venue.toLowerCase().includes(q) ||
      e.artists.some((a) => a.toLowerCase().includes(q)) ||
      e.companions.some((c) => c.toLowerCase().includes(q))
    );
  });
}
