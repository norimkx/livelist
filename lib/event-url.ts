/**
 * URLs for an event's edit page (app/events/[id]/page.tsx). Shared by the
 * in-app links (settlements), the ics feed's DESCRIPTION and the AI API's
 * `editUrl`, so the route shape lives in one place.
 */

export const NEW_EVENT_PATH = "/events/new";

export function eventEditPath(id: string): string {
  return `/events/${encodeURIComponent(id)}`;
}

/** Whether `pathname` is the create or edit page (/events/new, /events/[id]). */
export function isEventFormPath(pathname: string): boolean {
  return /^\/events\/[^/]+$/.test(pathname);
}

/** Absolute URL when `origin` is given (e.g. WEBAUTHN_ORIGIN), otherwise the relative path. */
export function eventEditUrl(id: string, origin?: string | null): string {
  const base = (origin ?? "").replace(/\/+$/, "");
  return `${base}${eventEditPath(id)}`;
}
