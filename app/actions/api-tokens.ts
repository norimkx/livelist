"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { generateApiToken } from "@/lib/api-tokens";
import { API_TOKEN_NAME_MAX_LENGTH, MAX_API_TOKENS_PER_USER } from "@/lib/constants";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Issues a new API token. The plaintext is returned only here — it can't be shown again. */
export async function createApiToken(name: string): Promise<ActionResult<{ token: string }>> {
  const userId = await requireUserId();
  const trimmed = name.trim().slice(0, API_TOKEN_NAME_MAX_LENGTH);
  if (!trimmed) {
    return { ok: false, error: "トークンの名前を入力してください" };
  }

  const count = await prisma.apiToken.count({ where: { userId } });
  if (count >= MAX_API_TOKENS_PER_USER) {
    return { ok: false, error: `APIトークンは${MAX_API_TOKENS_PER_USER}個まで発行できます。不要なものを削除してください` };
  }

  const { token, tokenHash, prefix } = generateApiToken();
  try {
    await prisma.apiToken.create({ data: { userId, name: trimmed, tokenHash, prefix } });
  } catch {
    return { ok: false, error: "APIトークンの発行に失敗しました" };
  }

  revalidatePath("/settings");
  return { ok: true, data: { token } };
}

export async function revokeApiToken(id: string): Promise<ActionResult<null>> {
  const userId = await requireUserId();
  const result = await prisma.apiToken.deleteMany({ where: { id, userId } });
  if (result.count === 0) {
    return { ok: false, error: "APIトークンが見つかりません" };
  }
  revalidatePath("/settings");
  return { ok: true, data: null };
}
