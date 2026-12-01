import { apiGetEvent, apiUpdateEvent } from "@/lib/api/events";
import { invalidJsonResponse, readJsonBody, resultResponse, withApiAuth } from "@/lib/api/http";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export const GET = withApiAuth<Context>(async (_request, userId, { params }) => {
  return resultResponse(await apiGetEvent(userId, (await params).id));
});

// PATCH /api/v1/events/:id — partial update; omitted fields are kept, null clears.
// No DELETE on purpose: deletion stays UI-only so an AI mistake can't lose data.
export const PATCH = withApiAuth<Context>(async (request, userId, { params }) => {
  const body = await readJsonBody(request);
  if (!body.ok) return invalidJsonResponse();
  return resultResponse(await apiUpdateEvent(userId, (await params).id, body.body));
});
