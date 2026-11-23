import { authenticateApiRequest } from "@/lib/api-auth";
import type { ApiResult } from "@/lib/api/events";

export const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function jsonResponse(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(body, { status, headers: { ...NO_STORE_HEADERS, ...headers } });
}

export function unauthorizedResponse(): Response {
  return jsonResponse({ error: "認証が必要です。設定画面で発行したAPIトークンを Authorization: Bearer で指定してください" }, 401, {
    "WWW-Authenticate": 'Bearer realm="livelist"',
  });
}

/** Maps an ApiResult to a REST JSON response (`{data}` on success, `{error, fieldErrors?}` otherwise). */
export function resultResponse<T>(result: ApiResult<T>, successStatus = 200): Response {
  if (result.ok) return jsonResponse({ data: result.data }, successStatus);
  return jsonResponse(
    { error: result.error, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) },
    result.status
  );
}

/** Parses a JSON request body; `ok: false` on malformed JSON. */
export async function readJsonBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

export function invalidJsonResponse(): Response {
  return jsonResponse({ error: "リクエストボディが正しいJSONではありません" }, 400);
}

/**
 * Wraps a route handler with bearer-token auth. middleware.ts deliberately
 * leaves /api/v1 and /api/mcp outside the cookie gate, so this is the only
 * auth these routes get — every handler must go through it.
 */
export function withApiAuth<C>(
  handler: (request: Request, userId: string, context: C) => Promise<Response>
): (request: Request, context: C) => Promise<Response> {
  return async (request, context) => {
    const userId = await authenticateApiRequest(request);
    if (!userId) return unauthorizedResponse();
    try {
      return await handler(request, userId, context);
    } catch {
      return jsonResponse({ error: "サーバーエラーが発生しました" }, 500);
    }
  };
}
