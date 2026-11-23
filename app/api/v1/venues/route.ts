import { apiListVenues } from "@/lib/api/events";
import { resultResponse, withApiAuth } from "@/lib/api/http";

export const dynamic = "force-dynamic";

// GET /api/v1/venues — venue names already used, most recent first (for consistent naming).
export const GET = withApiAuth(async (_request, userId) => {
  return resultResponse(await apiListVenues(userId));
});
