/**
 * Optional Discord notifications for security events, via an incoming
 * webhook URL in SECURITY_DISCORD_WEBHOOK_URL (unset = disabled).
 *
 * Fire-and-forget: never awaited by request handling and never throws, so a
 * slow or failing Discord can't affect the app. The same (event, key) pair is
 * sent at most once per cooldown, so an ongoing attack produces one message
 * per source instead of a flood (which would also be self-inflicted load).
 */

const COOLDOWN_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 3000;
const MAX_TRACKED_KEYS = 1000;
// Discord rejects `content` over 2000 characters.
const MAX_CONTENT_LENGTH = 1900;

const lastSentAt = new Map<string, number>();

export function resetDiscordNotifyCooldownsForTests(): void {
  lastSentAt.clear();
}

function shouldSend(dedupeKey: string, now: number): boolean {
  const last = lastSentAt.get(dedupeKey);
  if (last !== undefined && now - last < COOLDOWN_MS) return false;

  if (lastSentAt.size >= MAX_TRACKED_KEYS) {
    for (const [key, at] of lastSentAt) {
      if (now - at >= COOLDOWN_MS) lastSentAt.delete(key);
    }
    if (lastSentAt.size >= MAX_TRACKED_KEYS) lastSentAt.clear();
  }
  lastSentAt.set(dedupeKey, now);
  return true;
}

export function formatDiscordMessage(title: string, fields: Record<string, unknown>): string {
  const env = process.env.RAILWAY_ENVIRONMENT_NAME;
  const header = `🚨 **[LiveList${env ? ` / ${env}` : ""}] ${title}**`;
  const body = JSON.stringify(fields, null, 2);
  const content = `${header}\n\`\`\`json\n${body}\n\`\`\``;
  if (content.length <= MAX_CONTENT_LENGTH) return content;
  return `${header}\n\`\`\`json\n${body.slice(0, MAX_CONTENT_LENGTH - header.length - 20)}\n…\n\`\`\``;
}

/** Returns whether a request was sent (false when disabled or within cooldown). */
export function notifyDiscord(
  dedupeKey: string,
  title: string,
  fields: Record<string, unknown>,
  now: number = Date.now()
): boolean {
  const url = process.env.SECURITY_DISCORD_WEBHOOK_URL;
  if (!url) return false;
  if (!shouldSend(dedupeKey, now)) return false;

  try {
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: formatDiscordMessage(title, fields), allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {
      // Best-effort; the event is already in the server log.
    });
  } catch {
    return false;
  }
  return true;
}
