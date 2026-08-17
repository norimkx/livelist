"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { parseCompanions } from "@/lib/format";
import type { ActionResult } from "@/app/actions/events";

export async function toggleCompanionReimbursed(
  eventId: string,
  companionId: string,
  reimbursed: boolean
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  try {
    const event = await prisma.event.findFirst({
      where: { id: eventId, userId },
      select: { companions: true },
    });
    if (!event) {
      return { ok: false, error: "対象のライブ記録が見つかりません" };
    }
    const companions = parseCompanions(event.companions);
    const updated = companions.map((c) => (c.id === companionId ? { ...c, reimbursed } : c));
    await prisma.event.updateMany({
      where: { id: eventId, userId },
      data: { companions: updated as Prisma.InputJsonValue },
    });
    revalidatePath("/");
    revalidatePath("/events");
    revalidatePath("/settlements");
    return { ok: true, data: { id: eventId } };
  } catch (e) {
    return { ok: false, error: "精算状況の更新に失敗しました" };
  }
}
