import { authenticateApiRequest, consumeApiQuota, type ApiAuthResult } from "@/lib/api-auth";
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

export function rateLimitedResponse(retryAfterSec: number): Response {
  return jsonResponse(
    { error: `リクエストが多すぎます。${retryAfterSec}秒後に再試行してください`, retryAfterSeconds: retryAfterSec },
    429,
    { "Retry-After": String(retryAfterSec) }
  );
}

/** Response for a failed authenticateApiRequest (401, or 429 for an IP blocked after repeated bad tokens). */
export function apiAuthFailureResponse(auth: Exclude<ApiAuthResult, { ok: true }>): Response {
  return auth.reason === "rate_limited" ? rateLimitedResponse(auth.retryAfterSec) : unauthorizedResponse();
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
 * Wraps a route handler with bearer-token auth and the per-token rate limit.
 * proxy.ts deliberately leaves /api/v1 and /api/mcp outside the cookie gate,
 * so this is the only auth these routes get — every handler must go through it.
 */
export function withApiAuth<C>(
  handler: (request: Request, userId: string, context: C) => Promise<Response>
): (request: Request, context: C) => Promise<Response> {
  return async (request, context) => {
    const auth = await authenticateApiRequest(request);
    if (!auth.ok) return apiAuthFailureResponse(auth);
    const retryAfterSec = consumeApiQuota(auth);
    if (retryAfterSec !== null) return rateLimitedResponse(retryAfterSec);
    try {
      return await handler(request, auth.userId, context);
    } catch (e) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "[api] unhandled error",
          path: new URL(request.url).pathname,
          method: request.method,
          error: e instanceof Error ? e.message : String(e),
          at: new Date().toISOString(),
        })
      );
      return jsonResponse({ error: "サーバーエラーが発生しました" }, 500);
    }
  };
}
