import { listEvents } from "@/app/actions/events";
import { EventsPageClient } from "@/components/events/events-page-client";

export const dynamic = "force-dynamic";

// Filter/sort/view state is read from the URL query by EventsPageClient
// itself (lib/event-list-query.ts), not passed down from searchParams here.
export default async function EventsPage() {
  const events = await listEvents({ sort: "date-desc" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">ライブ記録一覧</h1>
        <p className="text-sm text-muted-foreground">
          参加したライブ・イベントの記録を検索・絞り込みできます
        </p>
      </div>
      <EventsPageClient initialEvents={events} />
    </div>
  );
}
