import { z } from "zod";
import type { Event } from "@prisma/client";

import {
  createEventForUser,
  getEventForUser,
  listEventsForUser,
  listVenuesForUser,
  updateEventForUser,
} from "@/lib/event-service";
import { eventEditUrl } from "@/lib/event-url";
import { parseCompanions, syncCompanionsToTicketCount } from "@/lib/format";
import { parseLinks } from "@/lib/links";
import { isOvernight, isValidTime } from "@/lib/time";
import type { EventFormInput } from "@/lib/validation";

/**
 * Operations behind the AI-facing API, shared by the REST routes
 * (app/api/v1/) and the MCP endpoint (app/api/mcp/). Everything takes an
 * already-authenticated userId (see lib/api-auth.ts) and goes through
 * lib/event-service.ts, so validation and ownership scoping are identical to
 * the UI's Server Actions.
 *
 * Differences from the UI form's input shape, to make it easier for an AI to
 * drive:
 * - `eventDate` is a plain "YYYY-MM-DD" JST calendar date (no time/zone).
 * - update is a partial patch merged onto the stored event, not a full
 *   replace — omitted fields are kept, `null` clears a nullable field.
 * - companion/link `id`s are optional and generated when missing.
 * - the same auto-fills the form does client-side are applied server-side:
 *   `isOvernightEnd` from start/end time (unless given explicitly),
 *   `ticketCount` = 1 when only `totalAmount` is set, and companion rows
 *   padded/truncated to `ticketCount - 1`.
 */

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 500; error: string; fieldErrors?: Record<string, string> };

const TICKET_STATUSES = ["PURCHASED", "APPLIED", "NOT_PURCHASED", "LOST"] as const;
const EVENT_STATUSES = ["POSTPONED", "CANCELLED", "NOT_ATTENDED"] as const;
// List filter value meaning "eventStatus is null" (開催予定どおり).
export const EVENT_STATUS_NONE = "NONE";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dateString = z
  .string()
  .regex(DATE_RE, "日付は YYYY-MM-DD 形式で指定してください")
  // Round-trip check: Date silently rolls "2026-02-30" over to March 2.
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "存在しない日付です");

function dateStringToUtcMidnight(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** eventDate is stored as UTC-midnight of the JST calendar day, so its UTC Y/M/D *is* the JST date. */
function utcMidnightToDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const apiCompanionSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().default(""),
    reimbursed: z.boolean().optional(),
    amountOverride: z.number().int().nonnegative().nullable().optional(),
  })
  .strict();

const apiLinkSchema = z
  .object({
    id: z.string().min(1).optional(),
    url: z.string(),
    label: z.string(),
  })
  .strict();

// Only shape/type checks here; content rules (required fields, max lengths,
// HH:mm format, amount ⇒ ticketCount, ...) are enforced afterwards by
// eventFormSchema via lib/event-service.ts, the single source of truth.
// .strict() so a misspelled field name is reported instead of silently ignored.
export const apiEventPatchSchema = z
  .object({
    title: z.string(),
    eventDate: dateString,
    venue: z.string(),
    openTime: z.string().nullable(),
    startTime: z.string().nullable(),
    endTime: z.string().nullable(),
    isOvernightEnd: z.boolean(),
    ticketStatus: z.enum(TICKET_STATUSES),
    eventStatus: z.enum(EVENT_STATUSES).nullable(),
    totalAmount: z.number().int().nullable(),
    ticketCount: z.number().int().nullable(),
    companions: z.array(apiCompanionSchema),
    links: z.array(apiLinkSchema),
    memo: z.string().nullable(),
  })
  .partial()
  .strict();

export const apiEventCreateSchema = apiEventPatchSchema.required({ title: true, eventDate: true, venue: true });

export type ApiEventPatch = z.infer<typeof apiEventPatchSchema>;
export type ApiEventCreate = z.infer<typeof apiEventCreateSchema>;

export type ApiEvent = {
  id: string;
  title: string;
  eventDate: string;
  openTime: string | null;
  startTime: string | null;
  endTime: string | null;
  isOvernightEnd: boolean;
  venue: string;
  ticketStatus: Event["ticketStatus"];
  eventStatus: Event["eventStatus"];
  totalAmount: number | null;
  ticketCount: number | null;
  companions: ReturnType<typeof parseCompanions>;
  links: ReturnType<typeof parseLinks>;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
  /** LiveList の編集画面 URL (absolute when WEBAUTHN_ORIGIN is set). */
  editUrl: string;
};

export function serializeEvent(event: Event): ApiEvent {
  return {
    id: event.id,
    title: event.title,
    eventDate: utcMidnightToDateString(event.eventDate),
    openTime: event.openTime,
    startTime: event.startTime,
    endTime: event.endTime,
    isOvernightEnd: event.isOvernightEnd,
    venue: event.venue,
    ticketStatus: event.ticketStatus,
    eventStatus: event.eventStatus,
    totalAmount: event.totalAmount,
    ticketCount: event.ticketCount,
    companions: parseCompanions(event.companions),
    links: parseLinks(event.links),
    memo: event.memo,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    editUrl: eventEditUrl(event.id, process.env.WEBAUTHN_ORIGIN),
  };
}

function eventToFormInput(event: Event): EventFormInput {
  return {
    title: event.title,
    eventDate: event.eventDate,
    openTime: event.openTime,
    startTime: event.startTime,
    endTime: event.endTime,
    isOvernightEnd: event.isOvernightEnd,
    venue: event.venue,
    ticketStatus: event.ticketStatus,
    eventStatus: event.eventStatus,
    totalAmount: event.totalAmount,
    ticketCount: event.ticketCount,
    companions: parseCompanions(event.companions),
    links: parseLinks(event.links),
    memo: event.memo,
  };
}

const EMPTY_BASE: EventFormInput = {
  title: "",
  eventDate: new Date(NaN),
  openTime: null,
  startTime: null,
  endTime: null,
  isOvernightEnd: false,
  venue: "",
  ticketStatus: "NOT_PURCHASED",
  eventStatus: null,
  totalAmount: null,
  ticketCount: null,
  companions: [],
  links: [],
  memo: null,
};

type MergeResult = { ok: true; input: EventFormInput } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Merges an API patch onto a base (the stored event for update, defaults for
 * create) and applies the form's auto-fills. Pure — exported for tests.
 */
export function mergeEventPatch(base: EventFormInput, patch: ApiEventPatch): MergeResult {
  const merged: EventFormInput = { ...base };

  for (const key of Object.keys(patch) as (keyof ApiEventPatch)[]) {
    if (key === "eventDate" || key === "companions" || key === "links") continue;
    (merged as Record<string, unknown>)[key] = patch[key];
  }
  if (patch.eventDate !== undefined) merged.eventDate = dateStringToUtcMidnight(patch.eventDate);
  if (patch.links !== undefined) {
    merged.links = patch.links.map((l) => ({ id: l.id ?? crypto.randomUUID(), url: l.url, label: l.label }));
  }

  // Same as the form's handleTotalAmountChange: entering an amount with no
  // ticket count sets the count to 1.
  if (merged.totalAmount != null && merged.ticketCount == null) {
    merged.ticketCount = 1;
  }

  const ticketCount = typeof merged.ticketCount === "number" ? merged.ticketCount : null;
  const maxCompanions = ticketCount && ticketCount >= 2 ? ticketCount - 1 : 0;
  let companions = parseCompanions(base.companions);
  if (patch.companions !== undefined) {
    if (patch.companions.length > maxCompanions) {
      return {
        ok: false,
        fieldErrors: {
          companions: `同行者はチケット枚数 - 1 人 (現在 ${maxCompanions} 人) までです。先に ticketCount を増やしてください`,
        },
      };
    }
    companions = patch.companions.map((c) => ({
      id: c.id ?? crypto.randomUUID(),
      name: c.name,
      reimbursed: c.reimbursed ?? false,
      amountOverride: c.amountOverride ?? null,
    }));
  }
  // Same as the form's setTicketCount: one companion row per extra ticket.
  merged.companions = syncCompanionsToTicketCount(companions, ticketCount);

  // Same as the form's start/end handlers: infer the overnight flag from the
  // clock times unless the caller set it explicitly.
  const timesChanged = patch.startTime !== undefined || patch.endTime !== undefined;
  if (patch.isOvernightEnd === undefined && timesChanged) {
    const start = merged.startTime ?? null;
    const end = merged.endTime ?? null;
    merged.isOvernightEnd = isValidTime(start) && isValidTime(end) ? isOvernight(start, end) : false;
  }

  return { ok: true, input: merged };
}

function invalidInput(error: z.ZodError): ApiResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(key in fieldErrors)) {
      fieldErrors[key] = issue.code === "unrecognized_keys" ? `未知のフィールドです: ${issue.keys.join(", ")}` : issue.message;
    }
  }
  return { ok: false, status: 400, error: "入力内容を確認してください", fieldErrors };
}

async function loadSerialized(userId: string, id: string): Promise<ApiResult<ApiEvent>> {
  const event = await getEventForUser(userId, id);
  if (!event) return { ok: false, status: 404, error: "イベントが見つかりません" };
  return { ok: true, data: serializeEvent(event) };
}

export async function apiGetEvent(userId: string, id: string): Promise<ApiResult<ApiEvent>> {
  return loadSerialized(userId, id);
}

export async function apiCreateEvent(userId: string, raw: unknown): Promise<ApiResult<ApiEvent>> {
  const parsed = apiEventCreateSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const merged = mergeEventPatch(EMPTY_BASE, parsed.data);
  if (!merged.ok) return { ok: false, status: 400, error: "入力内容を確認してください", fieldErrors: merged.fieldErrors };

  const result = await createEventForUser(userId, merged.input);
  if (!result.ok) {
    return { ok: false, status: result.fieldErrors ? 400 : 500, error: result.error, fieldErrors: result.fieldErrors };
  }
  return loadSerialized(userId, result.data.id);
}

export async function apiUpdateEvent(userId: string, id: string, raw: unknown): Promise<ApiResult<ApiEvent>> {
  const parsed = apiEventPatchSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const existing = await getEventForUser(userId, id);
  if (!existing) return { ok: false, status: 404, error: "イベントが見つかりません" };

  const merged = mergeEventPatch(eventToFormInput(existing), parsed.data);
  if (!merged.ok) return { ok: false, status: 400, error: "入力内容を確認してください", fieldErrors: merged.fieldErrors };

  const result = await updateEventForUser(userId, id, merged.input);
  if (!result.ok) {
    if (result.fieldErrors) return { ok: false, status: 400, error: result.error, fieldErrors: result.fieldErrors };
    // updateMany matched nothing: deleted between the read above and the write.
    if (result.error === "イベントが見つかりません") return { ok: false, status: 404, error: result.error };
    return { ok: false, status: 500, error: result.error };
  }
  return loadSerialized(userId, id);
}

const MAX_LIST_LIMIT = 500;
const DEFAULT_LIST_LIMIT = 100;

export const apiListEventsParamsSchema = z
  .object({
    query: z.string().optional(),
    from: dateString.optional(),
    to: dateString.optional(),
    venue: z.string().optional(),
    ticketStatus: z.enum(TICKET_STATUSES).optional(),
    eventStatus: z.enum([...EVENT_STATUSES, EVENT_STATUS_NONE]).optional(),
    sort: z.enum(["date-asc", "date-desc"]).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_LIST_LIMIT).optional(),
  })
  .strict();

export type ApiListEventsParams = z.input<typeof apiListEventsParamsSchema>;

export async function apiListEvents(
  userId: string,
  raw: unknown
): Promise<ApiResult<{ events: ApiEvent[]; count: number }>> {
  const parsed = apiListEventsParamsSchema.safeParse(raw ?? {});
  if (!parsed.success) return invalidInput(parsed.error);
  const p = parsed.data;

  const events = await listEventsForUser(userId, {
    query: p.query,
    from: p.from ? dateStringToUtcMidnight(p.from) : undefined,
    to: p.to ? dateStringToUtcMidnight(p.to) : undefined,
    venue: p.venue,
    ticketStatus: p.ticketStatus,
    eventStatus: p.eventStatus === undefined ? undefined : p.eventStatus === EVENT_STATUS_NONE ? null : p.eventStatus,
    sort: p.sort ?? "date-asc",
    limit: p.limit ?? DEFAULT_LIST_LIMIT,
  });
  return { ok: true, data: { events: events.map(serializeEvent), count: events.length } };
}

export async function apiListVenues(userId: string): Promise<ApiResult<{ venues: string[] }>> {
  return { ok: true, data: { venues: await listVenuesForUser(userId) } };
}
