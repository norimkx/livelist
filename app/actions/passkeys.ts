"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { AuthenticatorTransportFuture, RegistrationResponseJSON } from "@simplewebauthn/server";

import { prisma } from "@/lib/prisma";
import { cookieOptions, SESSION_COOKIE_NAME, signPayload, verifyPayload } from "@/lib/auth";
import { requireUserId } from "@/lib/session";
import { buildRegistrationOptions, verifyRegistrationCeremony } from "@/lib/webauthn";
import { generateRecoveryCodes, hashRecoveryCode } from "@/lib/recovery-codes";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

const WEBAUTHN_CHALLENGE_COOKIE = "livelist_webauthn_challenge";
const CHALLENGE_MAX_AGE_SECONDS = 5 * 60;
const EXPIRED_CEREMONY_ERROR = "セッションの有効期限が切れました。最初からやり直してください。";
const VERIFICATION_FAILED_ERROR = "パスキーの検証に失敗しました";

type AddPasskeyChallengePayload = {
  purpose: "add-passkey";
  challenge: string;
  userId: string;
};

export async function getAddPasskeyOptions(): Promise<ActionResult<Awaited<ReturnType<typeof buildRegistrationOptions>>>> {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { passkeys: true },
  });

  const options = await buildRegistrationOptions({
    userId: user.id,
    username: user.username,
    excludeCredentials: user.passkeys.map((p) => ({
      id: p.credentialId,
      transports: p.transports as AuthenticatorTransportFuture[],
    })),
  });

  const challengeToken = await signPayload(
    { purpose: "add-passkey", challenge: options.challenge, userId: user.id } satisfies AddPasskeyChallengePayload,
    CHALLENGE_MAX_AGE_SECONDS
  );
  (await cookies()).set(WEBAUTHN_CHALLENGE_COOKIE, challengeToken, cookieOptions(CHALLENGE_MAX_AGE_SECONDS));

  return { ok: true, data: options };
}

export async function verifyAddPasskey(response: RegistrationResponseJSON): Promise<ActionResult<null>> {
  const userId = await requireUserId();

  const challengeCookie = (await cookies()).get(WEBAUTHN_CHALLENGE_COOKIE)?.value;
  const payload = await verifyPayload<AddPasskeyChallengePayload>(challengeCookie);
  if (!payload || payload.purpose !== "add-passkey" || payload.userId !== userId) {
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
        userId,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports ?? [],
      },
    });
  } catch {
    return { ok: false, error: "パスキーの登録に失敗しました" };
  }

  (await cookies()).delete(WEBAUTHN_CHALLENGE_COOKIE);
  revalidatePath("/settings");
  return { ok: true, data: null };
}

export async function renamePasskey(id: string, label: string): Promise<ActionResult<null>> {
  const userId = await requireUserId();
  const trimmed = label.trim().slice(0, 50);

  const result = await prisma.passkey.updateMany({
    where: { id, userId },
    data: { deviceLabel: trimmed || null },
  });
  if (result.count === 0) {
    return { ok: false, error: "パスキーが見つかりません" };
  }

  revalidatePath("/settings");
  return { ok: true, data: null };
}

export async function deletePasskey(id: string): Promise<ActionResult<null>> {
  const userId = await requireUserId();

  const count = await prisma.passkey.count({ where: { userId } });
  if (count <= 1) {
    return { ok: false, error: "最後のパスキーは削除できません" };
  }

  const result = await prisma.passkey.deleteMany({ where: { id, userId } });
  if (result.count === 0) {
    return { ok: false, error: "パスキーが見つかりません" };
  }

  revalidatePath("/settings");
  return { ok: true, data: null };
}

export async function regenerateCalendarFeedToken(): Promise<ActionResult<{ calendarFeedToken: string }>> {
  const userId = await requireUserId();
  const user = await prisma.user.update({
    where: { id: userId },
    data: { calendarFeedToken: crypto.randomUUID() },
    select: { calendarFeedToken: true },
  });

  revalidatePath("/settings");
  return { ok: true, data: { calendarFeedToken: user.calendarFeedToken } };
}

export async function regenerateRecoveryCodes(): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const userId = await requireUserId();
  const recoveryCodes = generateRecoveryCodes();

  await prisma.$transaction([
    prisma.recoveryCode.deleteMany({ where: { userId } }),
    prisma.recoveryCode.createMany({
      data: recoveryCodes.map((code) => ({ userId, codeHash: hashRecoveryCode(code) })),
    }),
  ]);

  revalidatePath("/settings");
  return { ok: true, data: { recoveryCodes } };
}

export async function deleteOwnAccount(usernameConfirmation: string): Promise<ActionResult<null>> {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  if (user.role === "ADMIN") {
    return { ok: false, error: "Adminは自分自身を削除できません" };
  }
  if (usernameConfirmation.trim() !== user.username) {
    return { ok: false, error: "ユーザー名が一致しません" };
  }

  await prisma.user.delete({ where: { id: userId } });

  (await cookies()).delete(SESSION_COOKIE_NAME);
  return { ok: true, data: null };
}
