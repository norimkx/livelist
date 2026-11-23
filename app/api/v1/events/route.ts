import { apiCreateEvent, apiListEvents } from "@/lib/api/events";
import { invalidJsonResponse, readJsonBody, resultResponse, withApiAuth } from "@/lib/api/http";

export const dynamic = "force-dynamic";

// GET /api/v1/events?query=&from=YYYY-MM-DD&to=YYYY-MM-DD&venue=&ticketStatus=&eventStatus=&sort=&limit=
export const GET = withApiAuth(async (request, userId) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  return resultResponse(await apiListEvents(userId, params));
});

// POST /api/v1/events — body: ApiEventCreate (see lib/api/events.ts)
export const POST = withApiAuth(async (request, userId) => {
  const body = await readJsonBody(request);
  if (!body.ok) return invalidJsonResponse();
  return resultResponse(await apiCreateEvent(userId, body.body), 201);
});
