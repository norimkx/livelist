import { test, expect, type Page } from "@playwright/test";

import { prisma } from "@/lib/prisma";

// Each event has its own edit page (/events/[id], /events/new). Leaving it by
// cancel or save must go back to where the user came from without leaving
// the edit page in history ahead of it, so the browser's back button never
// shows it again (see components/in-app-navigation.tsx).

let eventId: string;
let eventTitle: string;

test.beforeEach(async ({}, testInfo) => {
  const devUser = await prisma.user.findUniqueOrThrow({ where: { username: "dev" } });
  eventTitle = `e2e編集ページ-${testInfo.project.name}-${Date.now()}-${testInfo.workerIndex}`;
  const created = await prisma.event.create({
    data: {
      userId: devUser.id,
      title: eventTitle,
      venue: "Playwright会場",
      eventDate: new Date(Date.UTC(2026, 8, 1)),
      ticketStatus: "PURCHASED",
      totalAmount: 20000,
      ticketCount: 2,
      companions: [{ id: "e2e-companion", name: "e2e同行者", reimbursed: false, amountOverride: null }],
    },
  });
  eventId = created.id;
});

test.afterEach(async () => {
  await prisma.event.deleteMany({ where: { id: eventId } });
});

/**
 * page.goto that retries when the dev server's first compile of a route
 * reloads the page mid-navigation ("interrupted by another navigation").
 */
async function gotoSettled(page: Page, url: string) {
  await expect(async () => {
    await page.goto(url);
  }).toPass();
}

const editUrlPattern = () => new RegExp(`/events/${eventId}$`);

/** Clicks the test event's edit link on /events, retrying until hydration has wired up client navigation. */
async function openEditFromList(page: Page) {
  const search = page.getByPlaceholder("タイトル・会場で検索");
  await expect(async () => {
    await search.fill("");
    await search.fill(eventTitle);
    await expect(page.getByText(/^1件$/)).toBeVisible({ timeout: 1000 });
    await page.getByRole("link", { name: "編集" }).first().click({ timeout: 1000 });
    await expect(page).toHaveURL(editUrlPattern(), { timeout: 3000 });
  }).toPass();
  await expect(page.getByRole("heading", { name: "ライブ記録を編集" })).toBeVisible();
  await expect(page.getByLabel("タイトル")).toHaveValue(eventTitle);
}

/**
 * Clicks a button on the (possibly not yet hydrated) edit page until the URL
 * leaves it. Once a click has landed the buttons stay disabled while the save
 * is in flight (slow on the dev server's first compile), so only re-click
 * while they're still enabled and otherwise keep waiting for the navigation.
 */
async function clickUntilLeft(page: Page, name: string) {
  const button = page.getByRole("button", { name });
  await expect(async () => {
    if (await button.isEnabled()) await button.click({ timeout: 1000 });
    await expect(page).not.toHaveURL(editUrlPattern(), { timeout: 3000 });
  }).toPass();
}

async function expectBackDoesNotReopenEdit(page: Page) {
  await page.goBack();
  await expect(page).not.toHaveURL(editUrlPattern());
  await expect(page.getByRole("heading", { name: "ライブ記録を編集" })).toBeHidden();
}

test("一覧 → 編集 → キャンセルで一覧に戻り、戻るで編集画面が再表示されない", async ({ page }) => {
  await gotoSettled(page, "/");
  await gotoSettled(page, "/events");
  await openEditFromList(page);

  await clickUntilLeft(page, "キャンセル");
  await expect(page).toHaveURL(/\/events\?q=/);
  await expect(page.getByPlaceholder("タイトル・会場で検索")).toHaveValue(eventTitle);

  await expectBackDoesNotReopenEdit(page);
  await expect(page).toHaveURL(/\/$/);
});

test("一覧 → 編集 → 保存で一覧に戻って更新内容が反映され、戻るで編集画面が再表示されない", async ({ page }) => {
  await gotoSettled(page, "/");
  await gotoSettled(page, "/events");
  await openEditFromList(page);

  const updatedTitle = `${eventTitle}-更新`;
  await page.getByLabel("タイトル").fill(updatedTitle);
  await clickUntilLeft(page, "更新する");

  await expect(page).toHaveURL(/\/events\?q=/);
  // The search term (the old title) still matches the new title as a prefix.
  await expect(page.getByText(updatedTitle)).toBeVisible();
  await expect.poll(async () => (await prisma.event.findUnique({ where: { id: eventId } }))?.title).toBe(updatedTitle);

  await expectBackDoesNotReopenEdit(page);
});

test("編集URLを直接開いてキャンセルすると /events に置き換わり、戻るで編集画面が出ない", async ({ page }) => {
  await gotoSettled(page, "/");
  await gotoSettled(page, `/events/${eventId}`);
  await expect(page.getByLabel("タイトル")).toHaveValue(eventTitle);

  await clickUntilLeft(page, "キャンセル");
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("heading", { name: "ライブ記録一覧" })).toBeVisible();

  // The edit page was replaced, so back skips straight to the page before it.
  await expectBackDoesNotReopenEdit(page);
  await expect(page).toHaveURL(/\/$/);
});

test("清算画面 → 編集 → キャンセルで清算画面に戻り、チェックボックスでは遷移しない", async ({ page }) => {
  await gotoSettled(page, "/settlements");
  const titleLink = page.getByRole("link", { name: eventTitle });
  await expect(titleLink).toBeVisible();

  // The 精算済み checkbox sits above the stretched link's overlay.
  const row = page.locator(".relative").filter({ has: titleLink }).first();
  await expect(async () => {
    await row.getByRole("checkbox").click({ timeout: 1000 });
    await expect
      .poll(
        async () => {
          const e = await prisma.event.findUnique({ where: { id: eventId } });
          return (e?.companions as { reimbursed: boolean }[] | undefined)?.[0]?.reimbursed;
        },
        { timeout: 3000 }
      )
      .toBe(true);
  }).toPass();
  await expect(page).toHaveURL(/\/settlements$/);

  // Show settled rows too, since the row just got settled.
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "すべて" }).click();

  await expect(async () => {
    await page.getByRole("link", { name: eventTitle }).click({ timeout: 1000 });
    await expect(page).toHaveURL(editUrlPattern(), { timeout: 3000 });
  }).toPass();
  await expect(page.getByLabel("タイトル")).toHaveValue(eventTitle);

  await clickUntilLeft(page, "キャンセル");
  await expect(page).toHaveURL(/\/settlements$/);
  await expect(page.getByRole("heading", { name: "チケット代清算" })).toBeVisible();
});

test("存在しないイベントIDの編集URLは404になる", async ({ page }) => {
  const response = await page.goto("/events/does-not-exist");
  expect(response?.status()).toBe(404);
});

test("一覧の状態 (検索語・年・表示切替) が編集から戻った後もURLごと復元される", async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name.startsWith("mobile-");
  // The device default (list on desktop, card on mobile) is left out of the URL.
  const defaultView = isMobile ? "カード" : "一覧";

  await gotoSettled(page, "/");
  await gotoSettled(page, "/events");

  // Seed the view toggle away from the default and back, so we check both
  // directions of the "default stays out of the URL" rule.
  await expect(async () => {
    await page.getByRole("button", { name: "カレンダー" }).click({ timeout: 1000 });
    await expect(page).toHaveURL(/view=calendar/, { timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: defaultView }).click();
  await expect(page).not.toHaveURL(/view=/);

  await page.getByRole("combobox").filter({ hasText: "すべての年" }).click();
  await page.getByRole("option", { name: "2026年" }).click();
  await expect(page).toHaveURL(/[?&]year=2026/);

  await openEditFromList(page);
  await clickUntilLeft(page, "キャンセル");

  await expect(page).toHaveURL(/[?&]year=2026/);
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === eventTitle);
  await expect(page.getByPlaceholder("タイトル・会場で検索")).toHaveValue(eventTitle);
  await expect(page.getByRole("combobox").filter({ hasText: "2026年" })).toBeVisible();
  await expect(page.getByText(/^1件$/)).toBeVisible();

  // Calendar view + month survive the round trip too.
  await page.getByRole("button", { name: "カレンダー" }).click();
  await page.getByRole("button", { name: "次の月" }).click();
  await expect(page).toHaveURL(/[?&]view=calendar/);
  await expect(page).toHaveURL(/[?&]cal=\d{4}-\d{2}/);
  const calendarUrl = page.url();
  const monthHeading = await page.getByRole("heading", { level: 3 }).first().textContent();

  await gotoSettled(page, `/events/${eventId}`);
  await page.goBack();
  await expect(page).toHaveURL(calendarUrl);
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText(monthHeading ?? "");
});
