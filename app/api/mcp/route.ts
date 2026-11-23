import { authenticateApiRequest } from "@/lib/api-auth";
import { jsonResponse, NO_STORE_HEADERS, unauthorizedResponse } from "@/lib/api/http";
import { handleMcpPayload, JSON_RPC_PARSE_ERROR, rpcError } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";

// MCP Streamable HTTP endpoint (stateless, JSON responses only). Auth is the
// same bearer API token as /api/v1 — middleware.ts leaves this path outside
// the cookie gate, so the check below is the only one.
export async function POST(request: Request): Promise<Response> {
  const userId = await authenticateApiRequest(request);
  if (!userId) return unauthorizedResponse();

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(rpcError(null, JSON_RPC_PARSE_ERROR, "Parse error"), 400);
  }

  const response = await handleMcpPayload(userId, payload);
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
