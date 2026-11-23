import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { SettingsPageClient } from "@/components/settings/settings-page-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const userId = await requireUserId();

  const [user, passkeys, recoveryCodeCount, apiTokens] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.passkey.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.recoveryCode.count({ where: { userId, usedAt: null } }),
    prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, prefix: true, createdAt: true, lastUsedAt: true },
    }),
  ]);

  const origin = process.env.WEBAUTHN_ORIGIN ?? "";
  const calendarFeedUrl = `${origin}/api/calendar/${user.calendarFeedToken}.ics`;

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
      apiTokens={apiTokens.map((t) => ({
        id: t.id,
        name: t.name,
        prefix: t.prefix,
        createdAt: t.createdAt.toISOString(),
        lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
      }))}
      origin={origin}
    />
  );
}
