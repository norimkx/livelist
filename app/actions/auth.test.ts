import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockRedirect, mockCookieGet, mockCookieSet, mockCookieDelete } = vi.hoisted(() => ({
  mockRedirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
  mockCookieGet: vi.fn(),
  mockCookieSet: vi.fn(),
  mockCookieDelete: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/headers", () => ({
  cookies: () => ({ get: mockCookieGet, set: mockCookieSet, delete: mockCookieDelete }),
  headers: () => new Headers({ "x-real-ip": "203.0.113.5" }),
}));
vi.mock("@/lib/discord-notify", () => ({ notifyDiscord: vi.fn() }));

vi.mock("@/lib/webauthn", () => ({
  buildRegistrationOptions: vi.fn(async () => ({ challenge: "reg-challenge" })),
  buildAuthenticationOptions: vi.fn(async () => ({ challenge: "login-challenge" })),
  verifyRegistrationCeremony: vi.fn(),
  verifyAuthenticationCeremony: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn(), create: vi.fn() },
    invite: { findUnique: vi.fn(), update: vi.fn() },
    passkey: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
    recoveryCode: { updateMany: vi.fn() },
    appSettings: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import { verifyAuthenticationCeremony, verifyRegistrationCeremony } from "@/lib/webauthn";
import { signPayload } from "@/lib/auth";
import {
  getRegistrationOptions,
  verifyRegistration,
  verifyRecoveryCode,
  getAuthenticationOptions,
  verifyAuthentication,
  logout,
} from "./auth";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { notifyDiscord } from "@/lib/discord-notify";
import { resetRateLimitsForTests } from "@/lib/rate-limit-policies";

type MockedPrisma = {
  user: Record<"findFirst" | "findUnique" | "count" | "create", ReturnType<typeof vi.fn>>;
  invite: Record<"findUnique" | "update", ReturnType<typeof vi.fn>>;
  passkey: Record<"findUnique" | "update" | "create", ReturnType<typeof vi.fn>>;
  recoveryCode: Record<"updateMany", ReturnType<typeof vi.fn>>;
  appSettings: Record<"findFirst", ReturnType<typeof vi.fn>>;
  $transaction: ReturnType<typeof vi.fn>;
};

const mockPrisma = prisma as unknown as MockedPrisma;

// These actions sign/verify real challenge & session cookies via lib/auth.ts
// (only @/lib/webauthn and @/lib/prisma are mocked above), so SESSION_SECRET
// must be set explicitly here rather than relying on a local .env being
// auto-loaded — CI has no .env file.
const ORIGINAL_SESSION_SECRET = process.env.SESSION_SECRET;

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitsForTests();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  process.env.SESSION_SECRET = "test-session-secret";
});

afterEach(() => {
  if (ORIGINAL_SESSION_SECRET === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = ORIGINAL_SESSION_SECRET;
  }
});

describe("getRegistrationOptions", () => {
  it("rejects an invalid username", async () => {
    const result = await getRegistrationOptions("a b");
    expect(result).toEqual({ ok: false, error: expect.any(String) });
    expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a username that's already taken", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce({ id: "existing" });
    const result = await getRegistrationOptions("taken-user");
    expect(result).toEqual({ ok: false, error: expect.any(String) });
  });

  it("requires an invite token when the User table isn't empty and registration is closed", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: false });
    const result = await getRegistrationOptions("newuser");
    expect(result.ok).toBe(false);
    expect(mockPrisma.invite.findUnique).not.toHaveBeenCalled();
  });

  it("rejects a revoked or exhausted invite when registration is closed", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.invite.findUnique.mockResolvedValueOnce({ revokedAt: null, usedCount: 2, maxUses: 2 });
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: false });
    const result = await getRegistrationOptions("newuser", "some-token");
    expect(result.ok).toBe(false);
  });

  it("allows registration without an invite when registration is open", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: true });
    const result = await getRegistrationOptions("newuser");
    expect(result.ok).toBe(true);
    expect(mockPrisma.invite.findUnique).not.toHaveBeenCalled();
  });

  it("ignores an invalid invite and still allows registration when registration is open", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.invite.findUnique.mockResolvedValueOnce({ revokedAt: null, usedCount: 2, maxUses: 2 });
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: true });
    const result = await getRegistrationOptions("newuser", "some-token");
    expect(result.ok).toBe(true);
  });

  it("allows registration without an invite when the User table is empty", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    const result = await getRegistrationOptions("firstuser");
    expect(result.ok).toBe(true);
    expect(mockCookieSet).toHaveBeenCalled();
  });

  it("allows registration with a valid invite", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.invite.findUnique.mockResolvedValueOnce({ revokedAt: null, usedCount: 0, maxUses: 1 });
    const result = await getRegistrationOptions("newuser", "some-token");
    expect(result.ok).toBe(true);
  });
});

describe("verifyRegistration", () => {
  it("fails when there's no valid challenge cookie", async () => {
    mockCookieGet.mockReturnValueOnce(undefined);
    const result = await verifyRegistration({} as never);
    expect(result).toEqual({ ok: false, error: expect.any(String) });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  async function withValidChallenge(inviteToken: string | null) {
    await getRegistrationOptions("newuser", inviteToken ?? undefined);
    const setCall = mockCookieSet.mock.calls.at(-1);
    mockCookieGet.mockReturnValue({ value: setCall![1] });
  }

  it("fails verification when the ceremony doesn't verify", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await withValidChallenge(null);
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({ verified: false } as never);

    const result = await verifyRegistration({} as never);
    expect(result).toEqual({ ok: false, error: expect.any(String) });
  });

  it("bootstraps the first user as ADMIN and issues a session", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await withValidChallenge(null);
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: { id: "cred-1", publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: [] },
      },
    } as never);

    const txUser = { count: vi.fn().mockResolvedValue(0), create: vi.fn().mockResolvedValue({ id: "u1" }) };
    const txPasskey = { create: vi.fn() };
    const txRecoveryCode = { createMany: vi.fn() };
    const txInvite = { findUnique: vi.fn(), update: vi.fn() };
    mockPrisma.$transaction.mockImplementationOnce(async (fn: (tx: unknown) => unknown) =>
      fn({ user: txUser, passkey: txPasskey, recoveryCode: txRecoveryCode, invite: txInvite })
    );

    const result = await verifyRegistration({} as never);
    expect(result.ok).toBe(true);
    expect(txUser.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: "ADMIN" }) })
    );
    expect(txInvite.update).not.toHaveBeenCalled();
    expect(mockCookieSet).toHaveBeenCalledWith(SESSION_COOKIE_NAME, expect.any(String), expect.any(Object));

    const lines = vi.mocked(console.warn).mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(lines).toContainEqual(
      expect.objectContaining({ event: "registration_succeeded", username: "newuser", role: "ADMIN", inviteId: null, ip: "203.0.113.5" })
    );
    expect(notifyDiscord).toHaveBeenCalledTimes(1);
    expect(notifyDiscord).toHaveBeenCalledWith(
      expect.stringMatching(/^registration_succeeded:/),
      "新規登録されました",
      expect.objectContaining({ username: "newuser", role: "ADMIN" })
    );
  });

  it("increments the invite's usedCount for a non-first-user registration", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.invite.findUnique.mockResolvedValueOnce({ id: "inv-1", revokedAt: null, usedCount: 0, maxUses: 2 });
    await withValidChallenge("some-token");
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: { id: "cred-2", publicKey: new Uint8Array([1]), counter: 0, transports: [] },
      },
    } as never);

    const txUser = { count: vi.fn().mockResolvedValue(1), create: vi.fn().mockResolvedValue({ id: "u2" }) };
    const txPasskey = { create: vi.fn() };
    const txRecoveryCode = { createMany: vi.fn() };
    const txInvite = { findUnique: vi.fn().mockResolvedValue({ id: "inv-1", revokedAt: null, usedCount: 0, maxUses: 2 }), update: vi.fn() };
    mockPrisma.$transaction.mockImplementationOnce(async (fn: (tx: unknown) => unknown) =>
      fn({ user: txUser, passkey: txPasskey, recoveryCode: txRecoveryCode, invite: txInvite })
    );

    const result = await verifyRegistration({} as never);
    expect(result.ok).toBe(true);
    expect(txUser.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: "MEMBER" }) })
    );
    expect(txInvite.update).toHaveBeenCalledWith({ where: { id: "inv-1" }, data: { usedCount: { increment: 1 } } });
  });

  it("allows registration without an invite when registration is open", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: true });
    await withValidChallenge(null);
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: { id: "cred-4", publicKey: new Uint8Array([1]), counter: 0, transports: [] },
      },
    } as never);

    const txUser = { count: vi.fn().mockResolvedValue(1), create: vi.fn().mockResolvedValue({ id: "u4" }) };
    const txPasskey = { create: vi.fn() };
    const txRecoveryCode = { createMany: vi.fn() };
    const txInvite = { findUnique: vi.fn(), update: vi.fn() };
    const txAppSettings = { findFirst: vi.fn().mockResolvedValue({ registrationOpen: true }) };
    mockPrisma.$transaction.mockImplementationOnce(async (fn: (tx: unknown) => unknown) =>
      fn({ user: txUser, passkey: txPasskey, recoveryCode: txRecoveryCode, invite: txInvite, appSettings: txAppSettings })
    );

    const result = await verifyRegistration({} as never);
    expect(result.ok).toBe(true);
    expect(txUser.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: "MEMBER", invitedById: undefined }) })
    );
    expect(txInvite.update).not.toHaveBeenCalled();
  });

  it("rejects registration when registration is closed and no valid invite was given", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(1);
    mockPrisma.appSettings.findFirst.mockResolvedValueOnce({ registrationOpen: true });
    await withValidChallenge(null);
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: { id: "cred-5", publicKey: new Uint8Array([1]), counter: 0, transports: [] },
      },
    } as never);

    const txUser = { count: vi.fn().mockResolvedValue(1), create: vi.fn() };
    const txPasskey = { create: vi.fn() };
    const txRecoveryCode = { createMany: vi.fn() };
    const txInvite = { findUnique: vi.fn(), update: vi.fn() };
    const txAppSettings = { findFirst: vi.fn().mockResolvedValue({ registrationOpen: false }) };
    mockPrisma.$transaction.mockImplementationOnce(async (fn: (tx: unknown) => unknown) =>
      fn({ user: txUser, passkey: txPasskey, recoveryCode: txRecoveryCode, invite: txInvite, appSettings: txAppSettings })
    );

    const result = await verifyRegistration({} as never);
    expect(result.ok).toBe(false);
    expect(txUser.create).not.toHaveBeenCalled();
  });

  it("reports a friendly error on a username collision (P2002)", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await withValidChallenge(null);
    vi.mocked(verifyRegistrationCeremony).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: { id: "cred-3", publicKey: new Uint8Array([1]), counter: 0, transports: [] },
      },
    } as never);

    const { Prisma } = await import("@prisma/client");
    mockPrisma.$transaction.mockImplementationOnce(async () => {
      throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.20.0",
      });
    });

    const result = await verifyRegistration({} as never);
    expect(result).toEqual({ ok: false, error: "このユーザー名は既に使われています" });
  });
});

describe("verifyRecoveryCode", () => {
  it("returns a generic error for an unknown username", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    const result = await verifyRecoveryCode("nobody", "AAAA-BBBB");
    expect(result.ok).toBe(false);
    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  it("returns a generic error when no recovery code matches", async () => {
    mockPrisma.user.findFirst.mockResolvedValueOnce({ id: "u1", recoveryCodes: [] });
    const result = await verifyRecoveryCode("someone", "AAAA-BBBB");
    expect(result.ok).toBe(false);
  });

  it("marks the matching code used and issues a recovery session cookie", async () => {
    const { hashRecoveryCode } = await import("@/lib/recovery-codes");
    const code = "ABCD-EFGH";
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: "u1",
      recoveryCodes: [{ id: "rc-1", codeHash: hashRecoveryCode(code) }],
    });
    (mockPrisma as unknown as { recoveryCode: { updateMany: ReturnType<typeof vi.fn> } }).recoveryCode.updateMany.mockResolvedValueOnce({
      count: 1,
    });

    const result = await verifyRecoveryCode("someone", code);
    expect(result.ok).toBe(true);
    expect(mockCookieSet).toHaveBeenCalled();
    // Every successful recovery is reported, since a leaked code looks the same.
    expect(notifyDiscord).toHaveBeenCalledWith("recovery_code_used:u1", expect.any(String), expect.objectContaining({ userId: "u1" }));
  });

  it("blocks an IP after 5 failures, rejecting the 6th attempt without querying the DB", async () => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: "u1", recoveryCodes: [] });
    for (let i = 0; i < 5; i++) {
      const result = await verifyRecoveryCode(`user${i}`, "AAAA-BBBB");
      expect(result).toEqual({ ok: false, error: "ユーザー名またはリカバリーコードが正しくありません" });
    }
    expect(notifyDiscord).toHaveBeenCalledTimes(1);
    mockPrisma.user.findFirst.mockClear();

    const sixth = await verifyRecoveryCode("user5", "AAAA-BBBB");
    expect(sixth.ok).toBe(false);
    expect(!sixth.ok && sixth.error).toContain("試行回数が多すぎます");
    expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
  });
});

describe("verifyAuthentication", () => {
  it("logs a successful login with the user and IP, without notifying Discord", async () => {
    const challenge = await signPayload({ purpose: "login", challenge: "login-challenge" }, 300);
    mockCookieGet.mockReturnValue({ value: challenge });
    mockPrisma.passkey.findUnique.mockResolvedValueOnce({
      id: "pk-1",
      userId: "u1",
      credentialId: "cred-1",
      publicKey: Buffer.from([1]),
      counter: 0,
      transports: [],
      user: { id: "u1", username: "alice", status: "ACTIVE" },
    });
    (verifyAuthenticationCeremony as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      verified: true,
      authenticationInfo: { newCounter: 1 },
    });
    const warn = vi.mocked(console.warn);

    const result = await verifyAuthentication({ id: "cred-1" } as never);

    expect(result).toEqual({ ok: true });
    const lines = warn.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(lines).toContainEqual(
      expect.objectContaining({ event: "login_succeeded", userId: "u1", username: "alice", ip: "203.0.113.5", passkeyId: "pk-1" })
    );
    expect(notifyDiscord).not.toHaveBeenCalled();
  });
});

describe("challenge issuance rate limit", () => {
  it("allows 30 option requests a minute per IP, then rejects", async () => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: "u1", passkeys: [] });
    for (let i = 0; i < 30; i++) {
      expect((await getAuthenticationOptions("someone")).ok).toBe(true);
    }
    const result = await getAuthenticationOptions("someone");
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain("試行回数が多すぎます");
  });
});

describe("logout", () => {
  it("deletes the session cookie without redirecting (the client navigates itself)", async () => {
    await logout();
    expect(mockCookieDelete).toHaveBeenCalledWith(SESSION_COOKIE_NAME);
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
