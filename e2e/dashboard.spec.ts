import { test, expect } from "@playwright/test";

test("ダッシュボードが表示され、コンソールエラーが出ない", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "ダッシュボード" })).toBeVisible();
  await expect(page.getByRole("link", { name: /総件数/ })).toBeVisible();

  expect(consoleErrors).toEqual([]);
});
