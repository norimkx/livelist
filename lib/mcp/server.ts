import {
  apiCreateEvent,
  apiGetEvent,
  apiListEvents,
  apiListVenues,
  apiUpdateEvent,
  EVENT_STATUS_NONE,
  type ApiResult,
} from "@/lib/api/events";

/**
 * Minimal, stateless MCP server (Streamable HTTP transport, JSON-response
 * mode — no SSE, no sessions) exposing the same operations as the REST API
 * (lib/api/events.ts) as tools. Hand-rolled instead of using
 * @modelcontextprotocol/sdk because only initialize/ping/tools are needed and
 * the SDK's HTTP transport is built around Node req/res rather than the
 * Fetch API Request/Response that App Router route handlers use.
 *
 * Transport-agnostic: app/api/mcp/route.ts handles HTTP + auth and passes the
 * parsed JSON body here with the authenticated userId.
 */

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"] as const;
const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

const SERVER_INFO = { name: "livelist", version: "1.0.0" };

const INSTRUCTIONS = `LiveList はライブ/コンサートの参戦記録アプリです。ユーザー本人のイベントだけを読み書きできます。
- eventDate は日本時間 (JST) の暦日で "YYYY-MM-DD"。時刻 (openTime/startTime/endTime) は別フィールドの "HH:mm"。
- 終演が翌日にまたがる場合 isOvernightEnd が true (省略時は開演・終演時刻から自動判定)。
- 新規登録の前に list_events で同じ日付・タイトルのイベントがないか確認し、重複登録を避けてください。
- 会場名は list_venues の既存表記に合わせると集計がぶれません。
- update_event は部分更新です。変更したいフィールドだけ渡してください (null でクリア)。
- 各イベントの editUrl はアプリの編集画面 URL です。登録・更新後にユーザーへ提示すると、画面で内容を確認・修正できます。
- イベントの削除はできません (アプリの画面から行ってください)。`;

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc: "2.0"; id?: JsonRpcId; method: string; params?: unknown };

type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: JsonRpcId; result: unknown }
  | { jsonrpc: "2.0"; id: JsonRpcId; error: { code: number; message: string; data?: unknown } };

export const JSON_RPC_PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

const TICKET_STATUS_DESC =
  "チケット状況: PURCHASED=購入済み, APPLIED=申込中 (抽選結果待ち), NOT_PURCHASED=未購入, LOST=落選";
const EVENT_STATUS_DESC = "開催状況: POSTPONED=延期, CANCELLED=中止, NOT_ATTENDED=不参加。予定どおり開催なら null";

const timeProp = (desc: string) => ({ type: ["string", "null"], pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", description: desc });

const EVENT_FIELDS_SCHEMA = {
  title: { type: "string", maxLength: 200, description: "公演タイトル (ツアー名・公演名など)" },
  eventDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "開催日 (JST) YYYY-MM-DD" },
  venue: { type: "string", maxLength: 200, description: "会場名" },
  openTime: timeProp("開場時刻 HH:mm"),
  startTime: timeProp("開演時刻 HH:mm"),
  endTime: timeProp("終演時刻 HH:mm"),
  isOvernightEnd: { type: "boolean", description: "終演が翌日か。省略時は開演/終演時刻から自動判定" },
  ticketStatus: { type: "string", enum: ["PURCHASED", "APPLIED", "NOT_PURCHASED", "LOST"], description: TICKET_STATUS_DESC },
  eventStatus: { type: ["string", "null"], enum: ["POSTPONED", "CANCELLED", "NOT_ATTENDED", null], description: EVENT_STATUS_DESC },
  totalAmount: {
    type: ["integer", "null"],
    minimum: 0,
    description: "チケット代の合計金額 (円、手数料込み)。無料なら 0、不明・未記入なら null。指定時に ticketCount が未設定なら 1 になる",
  },
  ticketCount: { type: ["integer", "null"], minimum: 1, description: "チケット枚数 (本人分を含む)" },
  companions: {
    type: "array",
    description:
      "同行者 (本人以外)。最大 ticketCount - 1 人で、足りない分は空欄で自動補完される。指定すると全体を置き換える",
    items: {
      type: "object",
      properties: {
        id: { type: "string", description: "既存の同行者を残す場合はその id。新規なら省略" },
        name: { type: "string", maxLength: 100 },
        reimbursed: { type: "boolean", description: "代金を精算済みか" },
        amountOverride: { type: ["integer", "null"], minimum: 0, description: "均等割り以外の負担額 (円)" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  links: {
    type: "array",
    description: "関連リンク (公式サイト・チケットページなど)。指定すると全体を置き換える",
    maxItems: 20,
    items: {
      type: "object",
      properties: {
        id: { type: "string", description: "既存リンクを残す場合はその id。新規なら省略" },
        url: { type: "string", format: "uri" },
        label: { type: "string", maxLength: 50 },
      },
      required: ["url", "label"],
      additionalProperties: false,
    },
  },
  memo: { type: ["string", "null"], maxLength: 4000, description: "自由メモ" },
};

type ToolDef = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: Record<string, boolean>;
  run: (userId: string, args: Record<string, unknown>) => Promise<ApiResult<unknown>>;
};

const TOOLS: ToolDef[] = [
  {
    name: "list_events",
    title: "イベント一覧",
    description:
      "ユーザーのイベントを検索・一覧取得する。既定は開催日の昇順で最大100件。登録前の重複チェックにも使う。",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "タイトル・会場名の部分一致 (大文字小文字無視)" },
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "この開催日以降 (YYYY-MM-DD, 含む)" },
        to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "この開催日以前 (YYYY-MM-DD, 含む)" },
        venue: { type: "string", description: "会場名の完全一致" },
        ticketStatus: EVENT_FIELDS_SCHEMA.ticketStatus,
        eventStatus: {
          type: "string",
          enum: ["POSTPONED", "CANCELLED", "NOT_ATTENDED", EVENT_STATUS_NONE],
          description: `${EVENT_STATUS_DESC}。${EVENT_STATUS_NONE} で予定どおり開催のものだけに絞る`,
        },
        sort: { type: "string", enum: ["date-asc", "date-desc"], description: "既定 date-asc" },
        limit: { type: "integer", minimum: 1, maximum: 500, description: "最大件数 (既定 100)" },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (userId, args) => apiListEvents(userId, args),
  },
  {
    name: "get_event",
    title: "イベント詳細",
    description: "id を指定してイベント1件の全項目を取得する。editUrl は LiveList の編集画面 URL。",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "イベント id" } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (userId, args) => apiGetEvent(userId, String(args.id ?? "")),
  },
  {
    name: "create_event",
    title: "イベント登録",
    description: "イベントを新規登録する。title, eventDate, venue は必須。登録後のイベントを返す。返り値の editUrl は LiveList の編集画面 URL なので、登録完了時にユーザーへ提示するとよい。",
    inputSchema: {
      type: "object",
      properties: EVENT_FIELDS_SCHEMA,
      required: ["title", "eventDate", "venue"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: (userId, args) => apiCreateEvent(userId, args),
  },
  {
    name: "update_event",
    title: "イベント編集",
    description:
      "既存イベントを部分更新する。id と変更したいフィールドだけを渡す (省略したフィールドは維持、null でクリア)。companions/links は渡すと全体置き換えなので、残したい要素は get_event で取得した id 付きで含めること。更新後のイベントを返す。返り値の editUrl は LiveList の編集画面 URL なので、更新完了時にユーザーへ提示するとよい。",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "イベント id" }, ...EVENT_FIELDS_SCHEMA },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (userId, args) => {
      const { id, ...patch } = args;
      return apiUpdateEvent(userId, String(id ?? ""), patch);
    },
  },
  {
    name: "list_venues",
    title: "会場名一覧",
    description: "過去に登録した会場名を新しい順に返す。登録時に表記を揃えるために使う。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (userId) => apiListVenues(userId),
  },
];

const TOOLS_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

function success(id: JsonRpcId, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

export function rpcError(id: JsonRpcId, code: number, message: string, data?: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message, ...(data !== undefined ? { data } : {}) } };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

async function callTool(userId: string, params: unknown, id: JsonRpcId): Promise<JsonRpcResponse> {
  if (!isObject(params) || typeof params.name !== "string") {
    return rpcError(id, INVALID_PARAMS, "params.name is required");
  }
  const tool = TOOLS_BY_NAME.get(params.name);
  if (!tool) return rpcError(id, INVALID_PARAMS, `Unknown tool: ${params.name}`);

  const args = params.arguments === undefined ? {} : params.arguments;
  if (!isObject(args)) return rpcError(id, INVALID_PARAMS, "params.arguments must be an object");

  const result = await tool.run(userId, args);
  if (result.ok) {
    const data = result.data as Record<string, unknown>;
    return success(id, {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      structuredContent: data,
      isError: false,
    });
  }
  // Tool-level failures (validation, not found) are reported as a tool
  // result with isError so the model can read the message and retry, per the
  // MCP spec — not as a JSON-RPC protocol error.
  const errorBody = { error: result.error, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) };
  return success(id, { content: [{ type: "text", text: JSON.stringify(errorBody, null, 2) }], isError: true });
}

async function handleRequest(userId: string, message: JsonRpcRequest): Promise<JsonRpcResponse> {
  const id = message.id ?? null;
  switch (message.method) {
    case "initialize": {
      const requested = isObject(message.params) ? message.params.protocolVersion : undefined;
      const protocolVersion =
        typeof requested === "string" && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
          ? requested
          : LATEST_PROTOCOL_VERSION;
      return success(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return success(id, {});
    case "tools/list":
      return success(id, {
        tools: TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations,
        })),
      });
    case "tools/call":
      return callTool(userId, message.params, id);
    default:
      return rpcError(id, METHOD_NOT_FOUND, `Method not found: ${message.method}`);
  }
}

function isRequest(v: unknown): v is JsonRpcRequest {
  return isObject(v) && v.jsonrpc === "2.0" && typeof v.method === "string";
}

/**
 * Handles one POSTed JSON-RPC payload (a single message, or a batch array for
 * pre-2025-06-18 clients). Returns `null` when it contained only
 * notifications/responses — the route then answers 202 with no body.
 */
export async function handleMcpPayload(
  userId: string,
  payload: unknown
): Promise<JsonRpcResponse | JsonRpcResponse[] | null> {
  const isBatch = Array.isArray(payload);
  const messages = isBatch ? payload : [payload];
  if (messages.length === 0) return rpcError(null, INVALID_REQUEST, "Empty batch");

  const responses: JsonRpcResponse[] = [];
  for (const message of messages) {
    if (!isRequest(message)) {
      // A client's JSON-RPC response (we never send server→client requests),
      // or garbage. Garbage with an id gets an error; otherwise ignore.
      if (isObject(message) && ("result" in message || "error" in message)) continue;
      responses.push(rpcError(isObject(message) && "id" in message ? (message.id as JsonRpcId) : null, INVALID_REQUEST, "Invalid Request"));
      continue;
    }
    // Notification (no id): e.g. notifications/initialized — nothing to reply.
    if (message.id === undefined) continue;
    try {
      responses.push(await handleRequest(userId, message));
    } catch {
      responses.push(rpcError(message.id, INTERNAL_ERROR, "Internal error"));
    }
  }

  if (responses.length === 0) return null;
  return isBatch ? responses : responses[0];
}
