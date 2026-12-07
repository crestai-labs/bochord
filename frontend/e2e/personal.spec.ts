import { expect, reviewerOn, test, uniqueName } from "./fixtures";

const HTML = (title: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1></body></html>`;

test("My project takes folders and documents that only its owner sees, and a shared one shows in Shared with me", async ({
  page,
  browser,
  bochord,
}) => {
  const personal = (await (await page.request.get("/v1/projects/personal")).json()) as {
    id: string;
  };
  const folderName = uniqueName("Private notes");
  const shared = uniqueName("Shared from mine");
  const hidden = uniqueName("Kept to me");

  await page.goto("/app/documents");
  const mine = page.getByRole("region", { name: "My project" });
  await mine.getByRole("button", { name: "New folder in My project" }).click();
  await page.getByRole("textbox", { name: "Folder name" }).fill(folderName);
  await page.getByRole("button", { name: "Create" }).click();
  const folderLink = mine.getByRole("link", { name: folderName });
  await expect(folderLink).toBeVisible();
  bochord.trackFolder((await folderLink.getAttribute("href"))!.split("/").pop()!);
  // My project is not one of the shared projects.
  await expect(
    page
      .getByRole("region", { name: "Projects" })
      .getByRole("link", { name: "My project" }),
  ).toHaveCount(0);

  const doc = await bochord.createDocument(shared, HTML(shared), personal.id);
  await bochord.createDocument(hidden, HTML(hidden), personal.id);
  await bochord.share(doc.id, "reviewer@example.com", "viewer");
  await page.reload();
  await expect(mine.getByRole("link", { name: shared })).toBeVisible();

  // The reader finds it in Shared with me, opens it, and sees nothing of
  // My project around it.
  const reviewer = await reviewerOn(browser, "/app/documents");
  const sharedWithMe = reviewer.getByRole("region", { name: "Shared with me" });
  await sharedWithMe.getByRole("link", { name: shared }).click();
  await expect(reviewer).toHaveURL(new RegExp(`/app/d/${doc.id}$`));
  await expect(reviewer.getByRole("link", { name: "My project" })).toHaveCount(0);
  await reviewer.getByRole("button", { name: "Documents" }).click();
  const sidebar = reviewer.getByRole("complementary", { name: "Documents" });
  await expect(sidebar.getByRole("navigation", { name: "My project" })).toBeVisible();
  await expect(sidebar.getByText(hidden)).toHaveCount(0);
  await expect(sidebar.getByText(folderName)).toHaveCount(0);
  await reviewer.context().close();

  // Its owner sees it in the My project of the sidebar.
  await page.goto(`/app/d/${doc.id}`);
  await page.getByRole("button", { name: "Documents" }).click();
  const tree = page
    .getByRole("complementary", { name: "Documents" })
    .getByRole("navigation", { name: "My project" });
  await expect(tree.getByRole("link", { name: shared })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(tree.getByRole("link", { name: folderName })).toBeVisible();
});

test("a document moves from My project to a shared project after the owner confirms", async ({
  page,
  bochord,
}) => {
  const personal = (await (await page.request.get("/v1/projects/personal")).json()) as {
    id: string;
  };
  const title = uniqueName("To share");
  const doc = await bochord.createDocument(title, HTML(title), personal.id);
  const project = await bochord.project();
  const projectTitle = (
    (await (await page.request.get(`/v1/folders/${project}`)).json()) as {
      title: string;
    }
  ).title;

  await page.goto(`/app/d/${doc.id}`);
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Move to folder" }).click();
  await page.getByRole("searchbox", { name: "Search folders" }).fill(projectTitle);
  await page
    .getByRole("list", { name: "Folders" })
    .getByRole("button", { name: projectTitle, exact: true })
    .click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(`members of “${projectTitle}”`);
  await confirm.getByRole("button", { name: "Move" }).click();
  await expect
    .poll(async () => (await bochord.getDocument(doc.id)).parent_folder_id)
    .toBe(project);
});
