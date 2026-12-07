import { devices } from "@playwright/test";
import {
  APP_ORIGIN,
  apiPost,
  continueWithDex,
  expect,
  reviewerOn,
  signedOutPage,
  test,
  uniqueName,
} from "./fixtures";

// The dev stack makes admin@example.com the administrator
// (BOCHORD_ADMIN_EMAILS in docker-compose.yml). retiree@example.com is a
// person of dev/dex-config.yaml whom these tests suspend.

const RETIREE = "retiree@example.com";

async function openAdministration(page: import("@playwright/test").Page) {
  await page.goto("/app/documents");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Administration" }).click();
  await expect(page).toHaveURL(/\/app\/admin$/);
  await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();
}

// confirmInMenu picks an item of the menu of a row and confirms it.
async function confirmInMenu(
  page: import("@playwright/test").Page,
  row: string,
  item: string,
  confirm: string,
) {
  await page.getByRole("button", { name: `Actions for ${row}`, exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: confirm }).click();
}

test("the administrator opens the administration from the account menu", async ({
  page,
}) => {
  await openAdministration(page);
  for (const name of ["Users", "Service accounts", "Projects", "Scripts", "Activity"]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  const users = page.getByRole("region", { name: "Users" });
  await expect(users.getByText("admin@example.com")).toBeVisible();
  await page
    .getByRole("region", { name: "Users" })
    .getByRole("button", { name: "Actions for admin", exact: true })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "You cannot suspend yourself" }),
  ).toHaveAttribute("aria-disabled", "true");
});

test("anyone else gets no administration", async ({ browser }) => {
  const reviewer = await reviewerOn(browser, "/app/documents");
  await reviewer.getByRole("button", { name: "Account menu" }).click();
  await expect(reviewer.getByRole("menuitem", { name: "Profile" })).toBeVisible();
  await expect(reviewer.getByRole("menuitem", { name: "Administration" })).toHaveCount(
    0,
  );
  await reviewer.keyboard.press("Escape");
  await reviewer.goto("/app/admin");
  await expect(reviewer.getByText("Page not found")).toBeVisible();
  expect((await reviewer.request.get("/v1/admin/users")).status()).toBe(404);
  await reviewer.context().close();
});

test("suspends a person who left, gives their project to another, and restores them", async ({
  page,
  browser,
}) => {
  const retiree = await signedOutPage(browser);
  await retiree.goto("/login?next=%2Fapp%2Fdocuments");
  await continueWithDex(retiree, RETIREE);
  await expect(retiree).toHaveURL(`${APP_ORIGIN}/app/documents`);
  const projectName = uniqueName("Retiree project");
  await apiPost(retiree, "/v1/folders", { title: projectName });

  await openAdministration(page);
  await confirmInMenu(page, "retiree", "Suspend", "Suspend");
  await expect(page.getByText("Suspended retiree.")).toBeVisible();
  expect((await retiree.request.get("/v1/me")).status()).toBe(401);

  const projects = page.getByRole("region", { name: "Projects" });
  await page.getByRole("button", { name: `Actions for ${projectName}` }).click();
  await page.getByRole("menuitem", { name: "Transfer ownership" }).click();
  await page
    .getByRole("textbox", { name: "Email of the new owner" })
    .fill("admin@example.com");
  await page.getByRole("button", { name: "Transfer ownership" }).click();
  await expect(
    page.getByText(`admin@example.com owns “${projectName}” now.`),
  ).toBeVisible();
  const row = projects.getByRole("row").filter({ hasText: projectName });
  await expect(row.getByText("admin@example.com")).toBeVisible();
  // The administrator owns it now, so it is in their projects.
  await page.goto("/app/documents");
  await expect(
    page
      .getByRole("region", { name: "Projects" })
      .getByRole("link", { name: projectName }),
  ).toBeVisible();

  await page.goto("/app/admin");
  await confirmInMenu(page, "retiree", "Restore", "Restore");
  await expect(page.getByText("Restored retiree.")).toBeVisible();
  const activity = page.getByRole("region", { name: "Activity" });
  await expect(activity.getByText(`Transferred project ${projectName}`)).toBeVisible();
  await expect(activity.getByText(`Suspended user ${RETIREE}`).first()).toBeVisible();
  await retiree.context().close();
});

test("suspends a bot, so that its key stops working, and restores it", async ({
  page,
  playwright,
}) => {
  const bot = (await apiPost(page, "/v1/service-accounts", {
    label: uniqueName("admin e2e")
      .replace(/[^a-z0-9]+/gi, "-")
      .toLowerCase(),
  })) as { name: string; key: { token: string } };
  const asBot = await playwright.request.newContext({
    baseURL: APP_ORIGIN,
    extraHTTPHeaders: { Authorization: `Bearer ${bot.key.token}` },
  });
  expect((await asBot.get("/v1/me")).status()).toBe(200);

  await openAdministration(page);
  await confirmInMenu(page, bot.name, "Suspend", "Suspend");
  await expect(page.getByText(`Suspended ${bot.name}.`)).toBeVisible();
  expect((await asBot.get("/v1/me")).status()).toBe(401);
  await confirmInMenu(page, bot.name, "Restore", "Restore");
  await expect(page.getByText(`Restored ${bot.name}.`)).toBeVisible();
  expect((await asBot.get("/v1/me")).status()).toBe(200);
  await asBot.dispose();
});

test("allows and revokes the scripts of a document the administrator can open", async ({
  page,
  bochord,
}) => {
  const title = uniqueName("Scripted");
  const doc = await bochord.createDocument(title, `<p>${title}</p><script>1</script>`);
  await openAdministration(page);
  const scripts = page.getByRole("region", { name: "Scripts" });
  await scripts.getByRole("button", { name: "Allow scripts" }).click();
  await page
    .getByRole("textbox", { name: "Document ID or link" })
    .fill(`${APP_ORIGIN}/app/d/${doc.id}`);
  await page.getByRole("dialog").getByRole("button", { name: "Allow scripts" }).click();
  await expect(scripts.getByRole("link", { name: title })).toBeVisible();
  await confirmInMenu(page, title, "Revoke scripts", "Revoke");
  await expect(scripts.getByRole("link", { name: title })).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Activity" })
      .getByText(`Revoked scripts ${doc.id}`),
  ).toBeVisible();
});

test("fits a phone", async ({ browser }) => {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    baseURL: APP_ORIGIN,
    storageState: "e2e/.auth/user.json",
  });
  const page = await context.newPage();
  await page.goto("/app/admin");
  await expect(page.getByRole("region", { name: "Activity" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
});
