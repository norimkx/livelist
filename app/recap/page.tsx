import { listEvents } from "@/app/actions/events";
import { RecapPageClient } from "@/components/recap/recap-page-client";

export const dynamic = "force-dynamic";

export default async function RecapPage() {
  // eventStatus: null (実績) — 延期/中止/不参加になったイベントは振り返りの対象外。
  const purchasedEvents = await listEvents({ ticketStatus: "PURCHASED", eventStatus: null, sort: "date-asc" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">サマリー</h1>
        <p className="text-sm text-muted-foreground">
          期間を指定して参加したライブ・イベントをまとめて振り返れます
        </p>
      </div>
      <RecapPageClient purchasedEvents={purchasedEvents} />
    </div>
  );
}
