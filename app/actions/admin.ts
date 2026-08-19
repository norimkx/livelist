"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { isRegistrationOpen } from "@/lib/app-settings";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function listUsers() {
  await requireAdmin();
  return prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { events: true } } },
  });
}

export async function lockUser(userId: string): Promise<ActionResult<null>> {
  const admin = await requireAdmin();
  if (userId === admin.id) {
    return { ok: false, error: "自分自身をロックすることはできません" };
  }

  await prisma.user.update({ where: { id: userId }, data: { status: "LOCKED" } });
  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function unlockUser(userId: string): Promise<ActionResult<null>> {
  await requireAdmin();
  await prisma.user.update({ where: { id: userId }, data: { status: "ACTIVE" } });
  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function deleteUser(userId: string): Promise<ActionResult<null>> {
  const admin = await requireAdmin();
  if (userId === admin.id) {
    return { ok: false, error: "自分自身を削除することはできません" };
  }

  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function listInvites() {
  await requireAdmin();
  return prisma.invite.findMany({
    orderBy: { createdAt: "desc" },
    include: { redeemedBy: { select: { id: true, username: true } } },
  });
}

export async function createInvite(maxUses: number): Promise<ActionResult<{ token: string }>> {
  const admin = await requireAdmin();
  const normalized = Math.max(1, Math.floor(maxUses) || 1);

  const invite = await prisma.invite.create({
    data: { createdById: admin.id, maxUses: normalized },
  });
  revalidatePath("/admin");
  return { ok: true, data: { token: invite.token } };
}

export async function updateInviteMaxUses(id: string, maxUses: number): Promise<ActionResult<null>> {
  await requireAdmin();

  const invite = await prisma.invite.findUnique({ where: { id } });
  if (!invite) {
    return { ok: false, error: "招待が見つかりません" };
  }

  const normalized = Math.max(1, Math.floor(maxUses) || 1);
  if (normalized < invite.usedCount) {
    return { ok: false, error: "既に利用された人数より少ない人数には設定できません" };
  }

  await prisma.invite.update({ where: { id }, data: { maxUses: normalized } });
  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function revokeInvite(id: string): Promise<ActionResult<null>> {
  await requireAdmin();
  await prisma.invite.update({ where: { id }, data: { revokedAt: new Date() } });
  revalidatePath("/admin");
  return { ok: true, data: null };
}

export async function getRegistrationOpen(): Promise<boolean> {
  await requireAdmin();
  return isRegistrationOpen(prisma);
}

export async function setRegistrationOpen(open: boolean): Promise<ActionResult<null>> {
  await requireAdmin();
  await prisma.appSettings.upsert({
    where: { id: 1 },
    update: { registrationOpen: open },
    create: { id: 1, registrationOpen: open },
  });
  revalidatePath("/admin");
  return { ok: true, data: null };
}
