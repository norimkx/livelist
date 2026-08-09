import { listEvents } from "@/app/actions/events";
import { EventsPageClient } from "@/components/events/events-page-client";

export const dynamic = "force-dynamic";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: { year?: string; status?: string; period?: string; view?: string; sort?: string };
}) {
  const events = await listEvents({ sort: "date-desc" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">ライブ記録一覧</h1>
        <p className="text-sm text-muted-foreground">
          参加したライブ・イベントの記録を検索・絞り込みできます
        </p>
      </div>
      <EventsPageClient
        initialEvents={events}
        initialFilters={{
          year: searchParams.year,
          status: searchParams.status,
          upcoming: searchParams.period === "upcoming",
          view: searchParams.view === "list" ? "list" : undefined,
          sort: searchParams.sort === "asc" ? "date-asc" : undefined,
        }}
      />
    </div>
  );
}
