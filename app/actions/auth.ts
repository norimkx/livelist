"use server";

import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { Prisma, type Invite, type PrismaClient } from "@prisma/client";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransport,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";

import { prisma } from "@/lib/prisma";
import { isRegistrationOpen } from "@/lib/app-settings";
import {
  cookieOptions,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signPayload,
  verifyPayload,
} from "@/lib/auth";
import {
  buildAuthenticationOptions,
  buildRegistrationOptions,
  verifyAuthenticationCeremony,
  verifyRegistrationCeremony,
} from "@/lib/webauthn";
import { generateRecoveryCodes, hashRecoveryCode, verifyRecoveryCode as codeMatches } from "@/lib/recovery-codes";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { rateLimiters, tooManyAttemptsMessage } from "@/lib/rate-limit-policies";
import { logSecurityEvent, truncateForLog } from "@/lib/security-log";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

const WEBAUTHN_CHALLENGE_COOKIE = "livelist_webauthn_challenge";
const RECOVERY_SESSION_COOKIE = "livelist_recovery_session";
const CHALLENGE_MAX_AGE_SECONDS = 5 * 60;
const RECOVERY_SESSION_MAX_AGE_SECONDS = 10 * 60;

const INVALID_INVITE_ERROR = "この招待リンクは無効です。管理者に新しいリンクを発行してもらってください。";
const EXPIRED_CEREMONY_ERROR = "セッションの有効期限が切れました。最初からやり直してください。";
const VERIFICATION_FAILED_ERROR = "パスキーの検証に失敗しました";

async function requestIp(): Promise<string> {
  return clientIpFromHeaders(await headers());
}

/**
 * Per-IP cap on WebAuthn challenge issuance. Returns an error message when
 * over the limit (logged once per window), or null to proceed.
 */
async function challengeRateLimitError(action: string): Promise<string | null> {
  const ip = await requestIp();
  const result = rateLimiters.challengeByIp.consume(ip);
  if (result.allowed) return null;
  if (result.crossed) logSecurityEvent("rate_limited", { limiter: "challengeByIp", action, ip });
  return tooManyAttemptsMessage(result.retryAfterSec);
}

/**
 * Wraps a passkey verification with the per-IP failure limit: rejects
 * up front (before any DB/crypto work) once the IP is blocked, and counts
 * each failed result. The limit tripping is notified to Discord.
 */
async function withAuthFailureLimit<R extends { ok: boolean; error?: string }>(
  action: "login" | "registration",
  run: () => Promise<R>
): Promise<R | { ok: false; error: string }> {
  const ip = await requestIp();
  const blocked = rateLimiters.authFailureByIp.isBlocked(ip);
  if (blocked.blocked) return { ok: false, error: tooManyAttemptsMessage(blocked.retryAfterSec) };

  const result = await run();
  if (!result.ok) {
    logSecurityEvent(action === "login" ? "login_failed" : "registration_failed", { ip, reason: result.error });
    const failure = rateLimiters.authFailureByIp.recordFailure(ip);
    if (failure.nowBlocked) {
      logSecurityEvent("rate_limited", { limiter: "authFailureByIp", action, ip }, { notify: true, notifyKey: ip });
    }
  }
  return result;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_-]{3,20}$/.test(username);
}

function inviteUsageError(
  invite: { revokedAt: Date | null; usedCount: number; maxUses: number } | null
): string | null {
  if (!invite || invite.revokedAt || invite.usedCount >= invite.maxUses) {
    return INVALID_INVITE_ERROR;
  }
  return null;
}

const REGISTRATION_CLOSED_ERROR = "現在、新規登録を停止しています。管理者にお問い合わせください。";

async function resolveInviteGate(
  client: PrismaClient | Prisma.TransactionClient,
  inviteToken: string | undefined,
  isFirstUser: boolean
): Promise<{ ok: true; invite: Invite | null } | { ok: false; error: string }> {
  if (isFirstUser) return { ok: true, invite: null };

  if (inviteToken) {
    const invite = await client.invite.findUnique({ where: { token: inviteToken } });
    if (!inviteUsageError(invite)) return { ok: true, invite };
  }

  if (await isRegistrationOpen(client)) return { ok: true, invite: null };

  return { ok: false, error: inviteToken ? INVALID_INVITE_ERROR : REGISTRATION_CLOSED_ERROR };
}

type RegistrationChallengePayload = {
  purpose: "register";
  challenge: string;
  username: string;
  userId: string;
  inviteToken: string | null;
};

type RecoveryRegistrationChallengePayload = {
  purpose: "recover-register";
  challenge: string;
  userId: string;
};

type LoginChallengePayload = {
  purpose: "login";
  challenge: string;
};

export async function getRegistrationOptions(
  username: string,
  inviteToken?: string
): Promise<ActionResult<PublicKeyCredentialCreationOptionsJSON>> {
  const limited = await challengeRateLimitError("getRegistrationOptions");
  if (limited) return { ok: false, error: limited };

  const trimmed = username.trim();
  if (!isValidUsername(trimmed)) {
    return { ok: false, error: "ユーザー名は英数字・アンダースコア・ハイフンで3〜20文字にしてください" };
  }

  const existing = await prisma.user.findFirst({
    where: { username: { equals: trimmed, mode: "insensitive" } },
  });
  if (existing) {
    return { ok: false, error: "このユーザー名は既に使われています" };
  }

  const isFirstUser = (await prisma.user.count()) === 0;
  const gate = await resolveInviteGate(prisma, inviteToken, isFirstUser);
  if (!gate.ok) return { ok: false, error: gate.error };

  const pendingUserId = crypto.randomUUID();
  const options = await buildRegistrationOptions({ userId: pendingUserId, username: trimmed });

  const challengeToken = await signPayload(
    {
      purpose: "register",
      challenge: options.challenge,
      username: trimmed,
      userId: pendingUserId,
      inviteToken: inviteToken ?? null,
    } satisfies RegistrationChallengePayload,
    CHALLENGE_MAX_AGE_SECONDS
  );
  (await cookies()).set(WEBAUTHN_CHALLENGE_COOKIE, challengeToken, cookieOptions(CHALLENGE_MAX_AGE_SECONDS));

  return { ok: true, data: options };
}

export async function verifyRegistration(
  response: RegistrationResponseJSON
): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return withAuthFailureLimit("registration", () => verifyRegistrationUnlimited(response));
}

async function verifyRegistrationUnlimited(
  response: RegistrationResponseJSON
): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const challengeCookie = (await cookies()).get(WEBAUTHN_CHALLENGE_COOKIE)?.value;
  const payload = await verifyPayload<RegistrationChallengePayload>(challengeCookie);
  if (!payload || payload.purpose !== "register") {
    return { ok: false, error: EXPIRED_CEREMONY_ERROR };
  }

  let verification;
  try {
    verification = await verifyRegistrationCeremony({ response, expectedChallenge: payload.challenge });
  } catch {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }
  if (!verification.verified || !verification.registrationInfo) {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }

  const { credential } = verification.registrationInfo;
  const recoveryCodes = generateRecoveryCodes();

  let created: { role: "ADMIN" | "MEMBER"; inviteId: string | null };
  try {
    created = await prisma.$transaction(async (tx) => {
      const isFirstUser = (await tx.user.count()) === 0;

      const gate = await resolveInviteGate(tx, payload.inviteToken ?? undefined, isFirstUser);
      if (!gate.ok) throw new Error(gate.error);
      const invite = gate.invite;

      const role = isFirstUser ? "ADMIN" : "MEMBER";
      const user = await tx.user.create({
        data: {
          id: payload.userId,
          username: payload.username,
          role,
          invitedById: invite?.id,
        },
      });

      await tx.passkey.create({
        data: {
          userId: user.id,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey),
          counter: credential.counter,
          transports: credential.transports ?? [],
        },
      });

      await tx.recoveryCode.createMany({
        data: recoveryCodes.map((code) => ({ userId: user.id, codeHash: hashRecoveryCode(code) })),
      });

      if (!isFirstUser && invite) {
        await tx.invite.update({ where: { id: invite.id }, data: { usedCount: { increment: 1 } } });
      }

      return { role, inviteId: invite?.id ?? null } as const;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "このユーザー名は既に使われています" };
    }
    const message = e instanceof Error ? e.message : "登録に失敗しました";
    return { ok: false, error: message };
  }

  // Ties a new account to the IP it was created from, and tells the
  // operator about every sign-up (registration may be open to anyone).
  logSecurityEvent(
    "registration_succeeded",
    {
      ip: await requestIp(),
      userId: payload.userId,
      username: payload.username,
      role: created.role,
      inviteId: created.inviteId,
    },
    { notify: true, notifyKey: payload.userId }
  );

  const token = await createSessionToken(payload.userId);
  (await cookies()).set(SESSION_COOKIE_NAME, token, cookieOptions(SESSION_MAX_AGE_SECONDS));
  (await cookies()).delete(WEBAUTHN_CHALLENGE_COOKIE);

  return { ok: true, data: { recoveryCodes } };
}

export async function getAuthenticationOptions(
  username?: string
): Promise<ActionResult<PublicKeyCredentialRequestOptionsJSON>> {
  const limited = await challengeRateLimitError("getAuthenticationOptions");
  if (limited) return { ok: false, error: limited };

  let allowCredentials: { id: string; transports?: AuthenticatorTransport[] }[] | undefined;

  if (username?.trim()) {
    const user = await prisma.user.findFirst({
      where: { username: { equals: username.trim(), mode: "insensitive" } },
      include: { passkeys: true },
    });
    allowCredentials = user?.passkeys.map((p) => ({
      id: p.credentialId,
      transports: p.transports as AuthenticatorTransport[],
    }));
  }

  const options = await buildAuthenticationOptions({ allowCredentials });

  const challengeToken = await signPayload(
    { purpose: "login", challenge: options.challenge } satisfies LoginChallengePayload,
    CHALLENGE_MAX_AGE_SECONDS
  );
  (await cookies()).set(WEBAUTHN_CHALLENGE_COOKIE, challengeToken, cookieOptions(CHALLENGE_MAX_AGE_SECONDS));

  return { ok: true, data: options };
}

export async function verifyAuthentication(
  response: AuthenticationResponseJSON
): Promise<{ ok: boolean; error?: string }> {
  return withAuthFailureLimit("login", () => verifyAuthenticationUnlimited(response));
}

async function verifyAuthenticationUnlimited(
  response: AuthenticationResponseJSON
): Promise<{ ok: boolean; error?: string }> {
  const challengeCookie = (await cookies()).get(WEBAUTHN_CHALLENGE_COOKIE)?.value;
  const payload = await verifyPayload<LoginChallengePayload>(challengeCookie);
  if (!payload || payload.purpose !== "login") {
    return { ok: false, error: EXPIRED_CEREMONY_ERROR };
  }

  const passkey = await prisma.passkey.findUnique({
    where: { credentialId: response.id },
    include: { user: true },
  });
  if (!passkey) {
    return { ok: false, error: "このパスキーは登録されていません" };
  }

  let verification;
  try {
    verification = await verifyAuthenticationCeremony({
      response,
      expectedChallenge: payload.challenge,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(passkey.publicKey),
        counter: passkey.counter,
        transports: passkey.transports as AuthenticatorTransport[],
      },
    });
  } catch {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }
  if (!verification.verified) {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }

  if (passkey.user.status !== "ACTIVE") {
    return { ok: false, error: "このアカウントは現在ログインできません" };
  }

  await prisma.passkey.update({
    where: { id: passkey.id },
    data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() },
  });

  // Log only, not notified (routine). Lets an IP seen in other security
  // events be traced back to the account(s) that signed in from it.
  logSecurityEvent("login_succeeded", {
    ip: await requestIp(),
    userId: passkey.userId,
    username: passkey.user.username,
    passkeyId: passkey.id,
  });

  const token = await createSessionToken(passkey.userId);
  (await cookies()).set(SESSION_COOKIE_NAME, token, cookieOptions(SESSION_MAX_AGE_SECONDS));
  (await cookies()).delete(WEBAUTHN_CHALLENGE_COOKIE);

  return { ok: true };
}

export async function verifyRecoveryCode(username: string, code: string): Promise<ActionResult<null>> {
  const ip = await requestIp();
  const usernameKey = truncateForLog(username.trim().toLowerCase());

  // Checked before touching the DB, so a blocked attacker costs nothing.
  const blockedByIp = rateLimiters.recoveryFailureByIp.isBlocked(ip);
  const blockedByUsername = rateLimiters.recoveryFailureByUsername.isBlocked(usernameKey);
  if (blockedByIp.blocked || blockedByUsername.blocked) {
    return {
      ok: false,
      error: tooManyAttemptsMessage(Math.max(blockedByIp.retryAfterSec, blockedByUsername.retryAfterSec)),
    };
  }

  const genericError = { ok: false as const, error: "ユーザー名またはリカバリーコードが正しくありません" };
  const fail = () => {
    logSecurityEvent("recovery_code_failed", { ip, username: usernameKey });
    if (rateLimiters.recoveryFailureByIp.recordFailure(ip).nowBlocked) {
      logSecurityEvent("rate_limited", { limiter: "recoveryFailureByIp", ip, username: usernameKey }, { notify: true, notifyKey: ip });
    }
    if (rateLimiters.recoveryFailureByUsername.recordFailure(usernameKey).nowBlocked) {
      logSecurityEvent(
        "rate_limited",
        { limiter: "recoveryFailureByUsername", ip, username: usernameKey },
        { notify: true, notifyKey: `user:${usernameKey}` }
      );
    }
    return genericError;
  };

  const user = await prisma.user.findFirst({
    where: { username: { equals: username.trim(), mode: "insensitive" } },
    include: { recoveryCodes: { where: { usedAt: null } } },
  });
  if (!user) return fail();

  const match = user.recoveryCodes.find((rc) => codeMatches(code, rc.codeHash));
  if (!match) return fail();

  const updated = await prisma.recoveryCode.updateMany({
    where: { id: match.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (updated.count === 0) return fail();

  // A successful recovery is how an account takeover with a leaked code
  // would look, so the operator is told about every one.
  logSecurityEvent(
    "recovery_code_used",
    { ip, userId: user.id, username: user.username, remainingCodes: user.recoveryCodes.length - 1 },
    { notify: true, notifyKey: user.id }
  );

  const recoverySessionToken = await signPayload({ uid: user.id }, RECOVERY_SESSION_MAX_AGE_SECONDS);
  (await cookies()).set(RECOVERY_SESSION_COOKIE, recoverySessionToken, cookieOptions(RECOVERY_SESSION_MAX_AGE_SECONDS));

  return { ok: true, data: null };
}

export async function getRecoveryRegistrationOptions(): Promise<
  ActionResult<PublicKeyCredentialCreationOptionsJSON>
> {
  const limited = await challengeRateLimitError("getRecoveryRegistrationOptions");
  if (limited) return { ok: false, error: limited };

  const recoveryCookie = (await cookies()).get(RECOVERY_SESSION_COOKIE)?.value;
  const session = await verifyPayload<{ uid: string }>(recoveryCookie);
  if (!session) {
    return { ok: false, error: EXPIRED_CEREMONY_ERROR };
  }

  const user = await prisma.user.findUnique({ where: { id: session.uid }, include: { passkeys: true } });
  if (!user) {
    return { ok: false, error: "ユーザーが見つかりません" };
  }

  const options = await buildRegistrationOptions({
    userId: user.id,
    username: user.username,
    excludeCredentials: user.passkeys.map((p) => ({
      id: p.credentialId,
      transports: p.transports as AuthenticatorTransport[],
    })),
  });

  const challengeToken = await signPayload(
    {
      purpose: "recover-register",
      challenge: options.challenge,
      userId: user.id,
    } satisfies RecoveryRegistrationChallengePayload,
    CHALLENGE_MAX_AGE_SECONDS
  );
  (await cookies()).set(WEBAUTHN_CHALLENGE_COOKIE, challengeToken, cookieOptions(CHALLENGE_MAX_AGE_SECONDS));

  return { ok: true, data: options };
}

export async function completeRecovery(
  response: RegistrationResponseJSON
): Promise<{ ok: boolean; error?: string }> {
  const recoveryCookie = (await cookies()).get(RECOVERY_SESSION_COOKIE)?.value;
  const session = await verifyPayload<{ uid: string }>(recoveryCookie);
  if (!session) {
    return { ok: false, error: EXPIRED_CEREMONY_ERROR };
  }

  const challengeCookie = (await cookies()).get(WEBAUTHN_CHALLENGE_COOKIE)?.value;
  const payload = await verifyPayload<RecoveryRegistrationChallengePayload>(challengeCookie);
  if (!payload || payload.purpose !== "recover-register" || payload.userId !== session.uid) {
    return { ok: false, error: EXPIRED_CEREMONY_ERROR };
  }

  let verification;
  try {
    verification = await verifyRegistrationCeremony({ response, expectedChallenge: payload.challenge });
  } catch {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }
  if (!verification.verified || !verification.registrationInfo) {
    return { ok: false, error: VERIFICATION_FAILED_ERROR };
  }

  const { credential } = verification.registrationInfo;

  try {
    await prisma.passkey.create({
      data: {
        userId: session.uid,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports ?? [],
      },
    });
  } catch {
    return { ok: false, error: "パスキーの登録に失敗しました" };
  }

  logSecurityEvent("recovery_completed", { ip: await requestIp(), userId: session.uid }, { notify: true, notifyKey: session.uid });

  const token = await createSessionToken(session.uid);
  (await cookies()).set(SESSION_COOKIE_NAME, token, cookieOptions(SESSION_MAX_AGE_SECONDS));
  (await cookies()).delete(WEBAUTHN_CHALLENGE_COOKIE);
  (await cookies()).delete(RECOVERY_SESSION_COOKIE);

  return { ok: true };
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE_NAME);
}
