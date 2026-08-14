import crypto from "node:crypto";

import { timingSafeEqual } from "@/lib/auth";

const RECOVERY_CODE_COUNT = 10;
const GROUP_LENGTH = 4;
// No 0/O/1/I to avoid transcription mistakes when a user copies these by hand.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomCode(): string {
  const bytes = crypto.randomBytes(GROUP_LENGTH * 2);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return `${out.slice(0, GROUP_LENGTH)}-${out.slice(GROUP_LENGTH)}`;
}

export function generateRecoveryCodes(count: number = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, randomCode);
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function hashRecoveryCode(code: string): string {
  return crypto.createHash("sha256").update(normalizeCode(code)).digest("hex");
}

export function verifyRecoveryCode(code: string, hash: string): boolean {
  return timingSafeEqual(hashRecoveryCode(code), hash);
}
