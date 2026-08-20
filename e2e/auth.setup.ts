import { test as setup, expect } from "@playwright/test";

import { prisma } from "@/lib/prisma";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/auth";

const STORAGE_STATE = "playwright/.auth/dev.json";

// Auth is passkey (WebAuthn) only, and WebKit doesn't support Playwright's
// CDP virtual-authenticator domain, so the passkey ceremony can't be driven
// here at all. Instead, mint the same signed session cookie the app itself
// issues (see lib/auth.ts) for the seeded "dev" user and inject it directly,
// bypassing the ceremony entirely.
setup("authenticate as seeded dev user", async ({ page, context }) => {
  const devUser = await prisma.user.findUnique({ where: { username: "dev" } });
  if (!devUser) {
    throw new Error(
      'Seed user "dev" not found. Run `npm run prisma:seed` against your local DB before running the e2e suite.'
    );
  }

  const token = await createSessionToken(devUser.id);

  await context.addCookies([
    {
      name: SESSION_COOKIE_NAME,
      value: token,
      url: "http://localhost:3000",
      httpOnly: true,
      sameSite: "Lax",
      expires: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
    },
  ]);

  await page.goto("/");
  await expect(page).toHaveURL("/");

  await context.storageState({ path: STORAGE_STATE });
});
