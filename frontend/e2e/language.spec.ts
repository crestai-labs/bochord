import type { Browser } from "@playwright/test";
import { AUTH_STATE_PATH, expect, test, uniqueName } from "./fixtures";

// A page of a browser in another language, signed in as the tests are, with
// no language chosen.
async function pageIn(browser: Browser, locale: string) {
  const context = await browser.newContext({ locale, storageState: AUTH_STATE_PATH });
  await context.addInitScript(() => window.localStorage.removeItem("bochord:language"));
  return context.newPage();
}

test("Profile switches the language, and a reload keeps it", async ({
  page,
  bochord,
}) => {
  await page.goto("/app/settings/profile");
  await expect(
    page.getByRole("heading", { name: "Profile", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.getByRole("button", { name: "日本語" }).click();
  await expect(page.getByRole("heading", { name: "プロフィール" })).toBeVisible();
  await expect(page.getByRole("button", { name: "アカウントメニュー" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("button", { name: "日本語" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await expect(page.getByRole("heading", { name: "プロフィール" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  // The main screens follow, and the words of the reader stay theirs.
  await page.goto("/app/documents");
  await expect(
    page.getByRole("heading", { name: "プロジェクト", exact: true }),
  ).toBeVisible();
  const title = uniqueName("Language");
  const doc = await bochord.createDocument(title, `<h1>${title}</h1>`);
  await page.goto(`/app/d/${doc.id}`);
  await expect(page.getByRole("button", { name: "共有" })).toBeVisible();
  await expect(page.getByRole("button", { name: "その他" })).toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(
    page
      .frameLocator('iframe[title="文書の表示"]')
      .frameLocator("iframe#bochord-doc")
      .locator("h1"),
  ).toHaveText(title);

  await page.goto("/app/settings/profile");
  await page.getByRole("button", { name: "简体中文" }).click();
  await expect(page.getByRole("heading", { name: "个人资料" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

  // Auto follows this browser, which is in English.
  await page.getByRole("button", { name: "自动" }).click();
  await expect(
    page.getByRole("heading", { name: "Profile", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("Auto follows the language of the browser", async ({ browser }) => {
  const ja = await pageIn(browser, "ja-JP");
  await ja.goto("/app/settings/profile");
  await expect(ja.getByRole("heading", { name: "プロフィール" })).toBeVisible();
  await expect(ja.locator("html")).toHaveAttribute("lang", "ja");
  await expect(ja.getByRole("button", { name: "自動" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await ja.context().close();

  const zh = await pageIn(browser, "zh-CN");
  await zh.goto("/app/settings/profile");
  await expect(zh.getByRole("heading", { name: "个人资料" })).toBeVisible();
  await expect(zh.locator("html")).toHaveAttribute("lang", "zh-CN");
  await zh.context().close();

  const fr = await pageIn(browser, "fr-FR");
  await fr.goto("/app/settings/profile");
  await expect(fr.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
  await fr.context().close();
});
