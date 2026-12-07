import { listEvents } from "@/app/actions/events";
import { SETTLEABLE_TICKET_STATUSES } from "@/lib/constants";
import { sortEvents } from "@/lib/event-filters";
import { buildSettlementRows } from "@/lib/settlements";
import { SettlementsPageClient } from "@/components/settlements/settlements-page-client";

export const dynamic = "force-dynamic";

export default async function SettlementsPage() {
  const events = await listEvents({ ticketStatus: { in: SETTLEABLE_TICKET_STATUSES }, sort: "date-asc" });
  const rows = buildSettlementRows(sortEvents(events, "date-asc"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">チケット代精算</h1>
        <p className="text-sm text-muted-foreground">連番者ごとのチケット代精算状況を確認・更新できます</p>
      </div>
      <SettlementsPageClient initialRows={rows} />
    </div>
  );
}
