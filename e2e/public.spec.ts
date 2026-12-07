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

test("未認証でトップにアクセスした場合は紹介ページへリダイレクトされる", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("紹介ページが表示され、横スクロールが発生しない", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "こんな画面で使えます" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ライブの登録・編集" })).toBeVisible();
  await expect(page.getByRole("img", { name: "サマリー画像の例 (1枚目)" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("紹介ページのヘッダからログイン・登録ページへ移動でき、そこから紹介ページへ戻れる", async ({ page }) => {
  await page.goto("/about");
  const header = page.locator("header");

  await expect(async () => {
    await header.getByRole("link", { name: "ログイン" }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 2000 });
  }).toPass();
  await expect(page.getByText("LiveList ログイン")).toBeVisible();

  await page.getByRole("link", { name: "LiveList とは?" }).click();
  await expect(page).toHaveURL(/\/about$/);

  await header.getByRole("link", { name: "新規登録" }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByText("LiveList アカウント登録")).toBeVisible();

  await header.getByRole("link", { name: "LiveList" }).click();
  await expect(page).toHaveURL(/\/about$/);
});

test("プライバシーポリシーが未認証で表示され、横スクロールが発生しない", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "プライバシーポリシー" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("利用規約が未認証で表示され、横スクロールが発生しない", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "利用規約" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
