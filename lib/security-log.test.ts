import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@/lib/discord-notify", () => ({ notifyDiscord: vi.fn() }));

import { notifyDiscord } from "@/lib/discord-notify";
import { fingerprint, logSecurityEvent, truncateForLog } from "./security-log";

const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

afterEach(() => {
  warn.mockClear();
});

describe("logSecurityEvent", () => {
  it("writes one JSON line that Railway can parse into attributes", () => {
    logSecurityEvent("rate_limited", { ip: "203.0.113.5", limiter: "x" });
    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.parse(warn.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "warn", kind: "security", event: "rate_limited", ip: "203.0.113.5", limiter: "x" });
    expect(line.at).toEqual(expect.any(String));
    expect(notifyDiscord).not.toHaveBeenCalled();
  });

  it("notifies Discord only when asked, deduplicated by event + key", () => {
    logSecurityEvent("recovery_code_used", { userId: "u1" }, { notify: true, notifyKey: "u1" });
    expect(notifyDiscord).toHaveBeenCalledWith("recovery_code_used:u1", expect.any(String), { event: "recovery_code_used", userId: "u1" });
  });
});

describe("fingerprint / truncateForLog", () => {
  it("fingerprints a secret without exposing it", () => {
    const fp = fingerprint("ll_secret-token");
    expect(fp).toMatch(/^[0-9a-f]{8}$/);
    expect(fp).toBe(fingerprint("ll_secret-token"));
    expect("ll_secret-token").not.toContain(fp);
  });

  it("truncates long attacker-controlled input", () => {
    expect(truncateForLog("a".repeat(100), 10)).toBe(`${"a".repeat(10)}…`);
    expect(truncateForLog("short")).toBe("short");
  });
});
