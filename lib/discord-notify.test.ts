import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { formatDiscordMessage, notifyDiscord, resetDiscordNotifyCooldownsForTests } from "./discord-notify";

const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));

beforeEach(() => {
  resetDiscordNotifyCooldownsForTests();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SECURITY_DISCORD_WEBHOOK_URL", "https://discord.example/webhook");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("notifyDiscord", () => {
  it("does nothing when the webhook URL isn't configured", () => {
    vi.stubEnv("SECURITY_DISCORD_WEBHOOK_URL", "");
    expect(notifyDiscord("k", "title", {})).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the message to the webhook with mentions disabled", () => {
    expect(notifyDiscord("k", "レート制限", { ip: "203.0.113.5" })).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://discord.example/webhook");
    const body = JSON.parse(init.body as string);
    expect(body.content).toContain("レート制限");
    expect(body.content).toContain("203.0.113.5");
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  it("sends the same key at most once per 10-minute cooldown", () => {
    expect(notifyDiscord("k", "t", {}, 0)).toBe(true);
    expect(notifyDiscord("k", "t", {}, 9 * 60 * 1000)).toBe(false);
    expect(notifyDiscord("other", "t", {}, 9 * 60 * 1000)).toBe(true);
    expect(notifyDiscord("k", "t", {}, 10 * 60 * 1000)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("swallows a failing request", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect(notifyDiscord("k", "t", {})).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
  });
});

describe("formatDiscordMessage", () => {
  it("stays under Discord's 2000-character limit", () => {
    expect(formatDiscordMessage("t", { long: "x".repeat(5000) }).length).toBeLessThanOrEqual(2000);
  });
});
