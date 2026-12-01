import { listVenuesForUser } from "@/lib/event-service";
import { requireUserId } from "@/lib/session";
import { EventForm } from "@/components/events/event-form";

export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  const userId = await requireUserId();
  const venueSuggestions = await listVenuesForUser(userId);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">ライブ記録を登録</h1>
      <EventForm venueSuggestions={venueSuggestions} />
    </div>
  );
}
