import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api/events", () => ({
  EVENT_STATUS_NONE: "NONE",
  apiListEvents: vi.fn(),
  apiGetEvent: vi.fn(),
  apiCreateEvent: vi.fn(),
  apiUpdateEvent: vi.fn(),
  apiListVenues: vi.fn(),
}));

import { apiCreateEvent, apiUpdateEvent } from "@/lib/api/events";
import { handleMcpPayload } from "./server";

const mockCreate = vi.mocked(apiCreateEvent);
const mockUpdate = vi.mocked(apiUpdateEvent);

beforeEach(() => {
  vi.clearAllMocks();
});

const rpc = (method: string, params?: unknown, id: number | string = 1) => ({ jsonrpc: "2.0", id, method, params });

describe("handleMcpPayload", () => {
  it("negotiates a supported protocol version and falls back to the latest otherwise", async () => {
    const ok = (await handleMcpPayload("u", rpc("initialize", { protocolVersion: "2025-03-26" }))) as {
      result: { protocolVersion: string; capabilities: unknown };
    };
    expect(ok.result.protocolVersion).toBe("2025-03-26");
    expect(ok.result.capabilities).toEqual({ tools: { listChanged: false } });

    const fallback = (await handleMcpPayload("u", rpc("initialize", { protocolVersion: "1999-01-01" }))) as {
      result: { protocolVersion: string };
    };
    expect(fallback.result.protocolVersion).toBe("2025-11-25");
  });

  it("returns null (→ 202) for notifications", async () => {
    expect(await handleMcpPayload("u", { jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
  });

  it("lists the tools, with no delete tool", async () => {
    const res = (await handleMcpPayload("u", rpc("tools/list"))) as { result: { tools: { name: string }[] } };
    expect(res.result.tools.map((t) => t.name)).toEqual([
      "list_events",
      "get_event",
      "create_event",
      "update_event",
      "list_venues",
    ]);
  });

  it("passes the authenticated userId and arguments to the operation, returning text + structuredContent", async () => {
    mockCreate.mockResolvedValueOnce({ ok: true, data: { id: "ev-1" } } as never);
    const res = (await handleMcpPayload(
      "user-1",
      rpc("tools/call", { name: "create_event", arguments: { title: "a" } })
    )) as { result: { isError: boolean; structuredContent: unknown; content: { text: string }[] } };

    expect(mockCreate).toHaveBeenCalledWith("user-1", { title: "a" });
    expect(res.result.isError).toBe(false);
    expect(res.result.structuredContent).toEqual({ id: "ev-1" });
    expect(JSON.parse(res.result.content[0].text)).toEqual({ id: "ev-1" });
  });

  it("splits update_event's id from the patch", async () => {
    mockUpdate.mockResolvedValueOnce({ ok: true, data: {} } as never);
    await handleMcpPayload("user-1", rpc("tools/call", { name: "update_event", arguments: { id: "ev-1", memo: "x" } }));
    expect(mockUpdate).toHaveBeenCalledWith("user-1", "ev-1", { memo: "x" });
  });

  it("reports operation failures as an isError tool result the model can read, not a protocol error", async () => {
    mockCreate.mockResolvedValueOnce({
      ok: false,
      status: 400,
      error: "入力内容を確認してください",
      fieldErrors: { title: "タイトルを入力してください" },
    } as never);
    const res = (await handleMcpPayload("u", rpc("tools/call", { name: "create_event", arguments: {} }))) as {
      result: { isError: boolean; content: { text: string }[] };
    };
    expect(res.result.isError).toBe(true);
    expect(JSON.parse(res.result.content[0].text).fieldErrors.title).toBe("タイトルを入力してください");
  });

  it("returns JSON-RPC errors for unknown tools and methods", async () => {
    const unknownTool = (await handleMcpPayload("u", rpc("tools/call", { name: "delete_event", arguments: {} }))) as {
      error: { code: number };
    };
    expect(unknownTool.error.code).toBe(-32602);

    const unknownMethod = (await handleMcpPayload("u", rpc("resources/list"))) as { error: { code: number } };
    expect(unknownMethod.error.code).toBe(-32601);
  });

  it("handles batches, skipping notifications", async () => {
    const res = (await handleMcpPayload("u", [
      rpc("ping", undefined, "a"),
      { jsonrpc: "2.0", method: "notifications/initialized" },
      rpc("ping", undefined, "b"),
    ])) as { id: string }[];
    expect(res.map((r) => r.id)).toEqual(["a", "b"]);
  });

  it("converts a thrown operation into an internal error rather than crashing", async () => {
    mockCreate.mockRejectedValueOnce(new Error("db down"));
    const res = (await handleMcpPayload("u", rpc("tools/call", { name: "create_event", arguments: {} }))) as {
      error: { code: number };
    };
    expect(res.error.code).toBe(-32603);
  });
});
