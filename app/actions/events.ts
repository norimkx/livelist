"use server";

import { requireUserId } from "@/lib/session";
import type { EventFormInput } from "@/lib/validation";
import {
  createEventForUser,
  deleteEventForUser,
  getEventForUser,
  listEventsForUser,
  listVenuesForUser,
  updateEventForUser,
  type ActionResult,
  type EventListFilters,
} from "@/lib/event-service";

// The actual logic (validation, `{id, userId}` scoping, revalidation) lives in
// lib/event-service.ts so the AI-facing API (lib/api/) can share it; these
// are thin session-authenticated wrappers.

export type { ActionResult, EventListFilters };

export async function createEvent(input: EventFormInput): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  return createEventForUser(userId, input);
}

export async function updateEvent(id: string, input: EventFormInput): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  return updateEventForUser(userId, id, input);
}

export async function deleteEvent(id: string): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  return deleteEventForUser(userId, id);
}

export async function getEvent(id: string) {
  const userId = await requireUserId();
  return getEventForUser(userId, id);
}

export async function listVenueSuggestions(): Promise<string[]> {
  const userId = await requireUserId();
  return listVenuesForUser(userId);
}

export async function listEvents(filters: EventListFilters = {}) {
  const userId = await requireUserId();
  return listEventsForUser(userId, filters);
}
