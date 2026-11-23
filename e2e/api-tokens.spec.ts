import { test, expect } from "@playwright/test";

// Issues an API token from /settings, uses it against the AI-facing REST API,
// then revokes it and checks it stops working. Runs serially per project
// because each project shares the one seeded dev user's token list.
test.describe.configure({ mode: "serial" });

test("設定画面でAPIトークンを発行・削除でき、削除後はAPIが401になる", async ({ page, request }, testInfo) => {
  const tokenName = `e2e-${testInfo.project.name}-${Date.now()}`;

  await page.goto("/settings");
  await expect(page.getByText("AI連携 (APIトークン)")).toBeVisible();

  // The input is a controlled component, so text typed before hydration is
  // dropped from React state and the button stays disabled — retry until
  // the fill sticks (seen on WebKit against a cold dev server). Clearing
  // first matters: React's value tracker adopts the pre-hydration DOM value,
  // so re-filling the identical string wouldn't fire onChange.
  const issueButton = page.getByRole("button", { name: "発行", exact: true });
  const nameInput = page.getByPlaceholder("用途 (例: Claude Code)");
  await expect(async () => {
    await nameInput.fill("");
    await nameInput.fill(tokenName);
    await expect(issueButton).toBeEnabled({ timeout: 1000 });
  }).toPass();
  await issueButton.click();

  const tokenBox = page.locator("p.font-mono", { hasText: /^ll_/ });
  await expect(tokenBox).toBeVisible();
  const token = (await tokenBox.textContent())!.trim();
  expect(token).toMatch(/^ll_/);
  await expect(page.getByText(tokenName)).toBeVisible();

  const ok = await request.get("/api/v1/events?limit=1", {
    headers: { Authorization: `Bearer ${token}`, Cookie: "" },
  });
  expect(ok.status()).toBe(200);

  await page.getByRole("button", { name: `${tokenName} を削除` }).click();
  await expect(page.getByText(tokenName)).toHaveCount(0);

  const revoked = await request.get("/api/v1/events?limit=1", {
    headers: { Authorization: `Bearer ${token}`, Cookie: "" },
  });
  expect(revoked.status()).toBe(401);
});
