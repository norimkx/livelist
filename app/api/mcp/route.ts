import { authenticateApiRequest, consumeApiQuota } from "@/lib/api-auth";
import { apiAuthFailureResponse, jsonResponse, NO_STORE_HEADERS, rateLimitedResponse } from "@/lib/api/http";
import { handleMcpPayload, JSON_RPC_PARSE_ERROR, rpcError } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";

// MCP Streamable HTTP endpoint (stateless, JSON responses only). Auth is the
// same bearer API token as /api/v1 — proxy.ts leaves this path outside
// the cookie gate, so the check below is the only one.
export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return apiAuthFailureResponse(auth);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(rpcError(null, JSON_RPC_PARSE_ERROR, "Parse error"), 400);
  }

  // Each message of a (legacy) JSON-RPC batch counts as one request, so
  // batching can't be used to get around the per-token limit.
  const retryAfterSec = consumeApiQuota(auth, Array.isArray(payload) ? Math.max(1, payload.length) : 1);
  if (retryAfterSec !== null) return rateLimitedResponse(retryAfterSec);

  const response = await handleMcpPayload(auth.userId, payload);
  if (response === null) return new Response(null, { status: 202, headers: NO_STORE_HEADERS });
  return jsonResponse(response);
}

// No server→client SSE stream and no sessions, so GET/DELETE aren't supported
// (the spec's prescribed answer is 405).
export function GET(): Response {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}

export function DELETE(): Response {
  return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}
