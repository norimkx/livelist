import { notFound } from "next/navigation";

import { getEventForUser, listVenuesForUser } from "@/lib/event-service";
import { requireUserId } from "@/lib/session";
import { EventForm } from "@/components/events/event-form";

export const dynamic = "force-dynamic";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, userId] = await Promise.all([params, requireUserId()]);
  // Scoped by userId: another user's event is indistinguishable from a
  // nonexistent one (404 either way).
  const [event, venueSuggestions] = await Promise.all([
    getEventForUser(userId, id),
    listVenuesForUser(userId),
  ]);
  if (!event) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">ライブ記録を編集</h1>
      <EventForm event={event} venueSuggestions={venueSuggestions} />
    </div>
  );
}
