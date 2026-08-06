/**
 * Time-of-day helpers for the event form. Times are plain "HH:mm" strings
 * (no date attached) since a live event's start/end can cross midnight.
 */

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(value: string | null | undefined): value is string {
  return !!value && TIME_RE.test(value);
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function toTimeString(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Adds `hours` to a "HH:mm" string, wrapping past midnight. */
export function addHoursToTime(time: string, hours: number): string {
  return toTimeString(toMinutes(time) + hours * 60);
}

/**
 * Given a start time and end time (both "HH:mm"), determines whether the
 * end time represents the following day — i.e. its clock value is not
 * later than the start time (e.g. start 23:00, end 04:00).
 */
export function isOvernight(startTime: string, endTime: string): boolean {
  if (!isValidTime(startTime) || !isValidTime(endTime)) return false;
  return toMinutes(endTime) <= toMinutes(startTime);
}

/** Default: end time defaults to 2 hours after start time. */
export function defaultEndTime(startTime: string): string {
  return addHoursToTime(startTime, 2);
}
