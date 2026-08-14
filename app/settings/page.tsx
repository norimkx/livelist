import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { SettingsPageClient } from "@/components/settings/settings-page-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const userId = await requireUserId();

  const [user, passkeys, recoveryCodeCount] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.passkey.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.recoveryCode.count({ where: { userId, usedAt: null } }),
  ]);

  const calendarFeedUrl = `${process.env.WEBAUTHN_ORIGIN ?? ""}/api/calendar/${user.calendarFeedToken}.ics`;

  return (
    <SettingsPageClient
      username={user.username}
      role={user.role}
      passkeys={passkeys.map((p) => ({
        id: p.id,
        deviceLabel: p.deviceLabel,
        createdAt: p.createdAt.toISOString(),
        lastUsedAt: p.lastUsedAt?.toISOString() ?? null,
      }))}
      recoveryCodeCount={recoveryCodeCount}
      calendarFeedUrl={calendarFeedUrl}
    />
  );
}
