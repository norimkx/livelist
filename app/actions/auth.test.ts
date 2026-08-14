import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockRedirect, mockCookieSet, mockCookieDelete } = vi.hoisted(() => ({
  mockRedirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
  mockCookieSet: vi.fn(),
  mockCookieDelete: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/headers", () => ({ cookies: () => ({ set: mockCookieSet, delete: mockCookieDelete }) }));

import { login, logout } from "./auth";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

const ORIGINAL_APP_PASSWORD = process.env.APP_PASSWORD;

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.APP_PASSWORD;
});

afterEach(() => {
  if (ORIGINAL_APP_PASSWORD === undefined) {
    delete process.env.APP_PASSWORD;
  } else {
    process.env.APP_PASSWORD = ORIGINAL_APP_PASSWORD;
  }
});

describe("login", () => {
  it("rejects a wrong password without setting a cookie or redirecting", async () => {
    process.env.APP_PASSWORD = "correct";
    const result = await login("wrong");
    expect(result).toEqual({ ok: false, error: "パスワードが違います" });
    expect(mockCookieSet).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("reports a server-side misconfiguration when APP_PASSWORD is unset", async () => {
    const result = await login("anything");
    expect(result).toEqual({ ok: false, error: "サーバー側でAPP_PASSWORDが設定されていません" });
  });

  it("sets the session cookie and redirects home on success", async () => {
    process.env.APP_PASSWORD = "correct";
    await expect(login("correct")).rejects.toThrow("REDIRECT:/");

    expect(mockCookieSet).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      expect.any(String),
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" })
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });
});

describe("logout", () => {
  it("deletes the session cookie and redirects to /login", async () => {
    await expect(logout()).rejects.toThrow("REDIRECT:/login");
    expect(mockCookieDelete).toHaveBeenCalledWith(SESSION_COOKIE_NAME);
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
