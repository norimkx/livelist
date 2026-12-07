import crypto from "node:crypto";

import { notifyDiscord } from "@/lib/discord-notify";

/**
 * Structured security logging: one JSON line per event on stdout/stderr, so
 * Railway's log view parses it into attributes — search with e.g.
 * `@kind:security` or `@event:rate_limited`. Never put a secret (API token,
 * calendar token, recovery code) in `fields`; use `fingerprint()` instead.
 */

export type SecurityEvent =
  | "rate_limited"
  | "login_succeeded"
  | "login_failed"
  | "registration_succeeded"
  | "registration_failed"
  | "recovery_code_failed"
  | "recovery_code_used"
  | "recovery_completed"
  | "api_token_invalid"
  | "calendar_token_invalid";

const EVENT_TITLES: Record<SecurityEvent, string> = {
  rate_limited: "レート制限が発動しました",
  login_succeeded: "ログインしました",
  login_failed: "ログインに失敗しました",
  registration_succeeded: "新規登録されました",
  registration_failed: "新規登録に失敗しました",
  recovery_code_failed: "リカバリーコードの照合に失敗しました",
  recovery_code_used: "リカバリーコードが使用されました",
  recovery_completed: "リカバリーでパスキーが追加されました",
  api_token_invalid: "無効な API トークンでアクセスされました",
  calendar_token_invalid: "無効なカレンダー購読 URL でアクセスされました",
};

export type SecurityLogFields = Record<string, string | number | boolean | null | undefined>;

export type SecurityLogOptions = {
  /** Also send to Discord (if configured), deduplicated by `notifyKey` per cooldown. */
  notify?: boolean;
  notifyKey?: string;
};

/** Short, non-reversible identifier for a secret, so log lines about the same token can be correlated. */
export function fingerprint(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex").slice(0, 8);
}

/** Truncates attacker-controlled input before it goes into a log line. */
export function truncateForLog(value: string, max = 64): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function logSecurityEvent(event: SecurityEvent, fields: SecurityLogFields, options: SecurityLogOptions = {}): void {
  const line = {
    level: "warn",
    kind: "security",
    event,
    message: `[security] ${event}`,
    ...fields,
    at: new Date().toISOString(),
  };
  console.warn(JSON.stringify(line));

  if (options.notify) {
    notifyDiscord(`${event}:${options.notifyKey ?? ""}`, EVENT_TITLES[event], { event, ...fields });
  }
}
