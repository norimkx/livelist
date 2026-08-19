import { getRegistrationOpen, listInvites, listUsers } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/session";
import { AdminPageClient } from "@/components/admin/admin-page-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await requireAdmin();
  const [users, invites, registrationOpen] = await Promise.all([
    listUsers(),
    listInvites(),
    getRegistrationOpen(),
  ]);

  return (
    <AdminPageClient
      currentUserId={admin.id}
      registrationOpen={registrationOpen}
      users={users.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        eventCount: u._count.events,
      }))}
      invites={invites.map((i) => ({
        id: i.id,
        token: i.token,
        maxUses: i.maxUses,
        usedCount: i.usedCount,
        createdAt: i.createdAt.toISOString(),
        revokedAt: i.revokedAt?.toISOString() ?? null,
        redeemedBy: i.redeemedBy.map((u) => u.username),
      }))}
    />
  );
}
