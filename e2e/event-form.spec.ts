import { test, expect } from "@playwright/test";

import { prisma } from "@/lib/prisma";

// Regression coverage for the iOS layout fixes in 105c1b6 (native date input
// fallback + time-field overflow). Runs only on the narrow-viewport
// projects, since these behaviors are gated by use-is-mobile.tsx's
// `(max-width: 639px)` breakpoint.
test.beforeEach(async ({}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile-"), "narrow-viewport only");
});

let createdTitle: string | undefined;

test.afterEach(async () => {
  // Guard: afterEach also runs for skipped (desktop) tests, and a Prisma
  // `where: { title: undefined }` matches every row.
  if (!createdTitle) return;
  await prisma.event.deleteMany({ where: { title: createdTitle } });
  createdTitle = undefined;
});

test("新規登録ページでネイティブ日付入力と時刻欄のレイアウトが崩れない", async ({ page }, testInfo) => {
  createdTitle = `Playwright WebKit確認用イベント-${testInfo.project.name}-${Date.now()}`;
  await page.goto("/events");
  // Retry until hydration has wired up client navigation on the link.
  await expect(async () => {
    await page.getByRole("link", { name: "新規登録" }).click({ timeout: 1000 });
    await expect(page).toHaveURL(/\/events\/new$/, { timeout: 3000 });
  }).toPass();

  const form = page.getByRole("form", { name: "ライブ記録を登録" });
  await expect(form).toBeVisible();
  // A new entry focuses the title field right away.
  await expect(page.getByLabel("タイトル")).toBeFocused();

  // 105c1b6: mobile falls back to a native <input type="date"> instead of
  // the Radix popover calendar, which iOS Safari failed to render.
  const dateInput = form.locator('input[type="date"]');
  await expect(dateInput).toBeVisible();

  // 105c1b6: the 開場/開演/終演 time-field grid must not overflow its
  // container width when stacked on mobile.
  const overflowing = await form.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(overflowing).toBe(false);
  const pageOverflowing = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(pageOverflowing).toBe(false);

  // The キャンセル/登録 bar is pinned to the very bottom of the screen, in
  // place of the bottom nav (hidden on this page).
  const submit = page.getByRole("button", { name: "登録する" });
  const viewportHeight = page.viewportSize()!.height;
  const submitBox = await submit.boundingBox();
  expect(submitBox).not.toBeNull();
  expect(submitBox!.y + submitBox!.height).toBeGreaterThan(viewportHeight - 80);
  await expect(page.getByRole("link", { name: "ダッシュボード" })).toBeHidden();

  await page.getByLabel("タイトル").fill(createdTitle);
  await dateInput.fill("2026-09-01");
  await page.getByPlaceholder("会場を入力").fill("Playwright会場");

  await page.getByRole("button", { name: "登録する" }).click();
  // Came from /events in-app, so saving goes back there.
  await expect(page).toHaveURL(/\/events$/);
  await expect.poll(() => prisma.event.count({ where: { title: createdTitle } })).toBe(1);
});
