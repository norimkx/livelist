import { test, expect } from "@playwright/test";

// Regression coverage for the iOS layout fixes in 105c1b6 (native date input
// fallback + time-field overflow). Runs only on the narrow-viewport
// projects, since these behaviors are gated by use-is-mobile.tsx's
// `(max-width: 639px)` breakpoint.
test.beforeEach(async ({}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile-"), "narrow-viewport only");
});

test("イベント作成ダイアログでネイティブ日付入力と時刻欄のレイアウトが崩れない", async ({ page }) => {
  await page.goto("/events");
  await page.getByRole("button", { name: "新規登録" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // 105c1b6: mobile falls back to a native <input type="date"> instead of
  // the Radix popover calendar, which iOS Safari failed to render.
  const dateInput = dialog.locator('input[type="date"]');
  await expect(dateInput).toBeVisible();

  // 105c1b6: the 開場/開演/終演 time-field grid must not overflow its
  // container width when stacked on mobile.
  const overflowing = await dialog.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(overflowing).toBe(false);

  await page.getByLabel("タイトル").fill("Playwright WebKit確認用イベント");
  await dateInput.fill("2026-09-01");
  await page.getByPlaceholder("会場を入力").fill("Playwright会場");

  await page.getByRole("button", { name: "登録する" }).click();
  await expect(dialog).toBeHidden();
});
