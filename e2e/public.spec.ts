import { test, expect } from "@playwright/test";

// Public pages (no session required) — checks the pages render and don't
// overflow horizontally on narrow WebKit/Gecko viewports.
test.use({ storageState: { cookies: [], origins: [] } });

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflowing = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflowing).toBe(false);
}

test("ログインページが表示され、横スクロールが発生しない", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("LiveList ログイン")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("登録ページが表示され、横スクロールが発生しない", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByText("LiveList アカウント登録")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("未認証で編集URLにアクセスすると、元のURLを next に保持してログインページへリダイレクトされる", async ({ page }) => {
  await page.goto("/events/x");
  await expect(page).toHaveURL(/\/login\?next=%2Fevents%2Fx$/);
  await expect(page.getByText("LiveList ログイン")).toBeVisible();
});

test("未認証でトップにアクセスした場合は next を付けずにログインページへリダイレクトされる", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});
