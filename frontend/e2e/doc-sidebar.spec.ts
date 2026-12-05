import { expect, renderedDocument, test, uniqueName } from "./fixtures";

const HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Column</title>
<style>main{max-width:600px;margin:0 auto}</style></head>
<body><main><h1>Column</h1><p>The text of a narrow column.</p></main></body></html>`;

test("the sidebar of a document lists the documents, and marks the open one", async ({
  page,
  bochord,
}) => {
  const title = uniqueName("Sidebar");
  const document = await bochord.createDocument(title, HTML);
  await page.goto(`/app/d/${document.id}`);
  await expect(renderedDocument(page).getByRole("heading")).toBeVisible();

  // The other tests keep it closed, for the width of the document.
  const sidebar = page.getByRole("complementary", { name: "Documents" });
  await expect(sidebar).toBeHidden();
  await page.getByRole("button", { name: "Documents" }).click();
  await expect(sidebar.getByRole("link", { name: title })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const frame = page.locator('iframe[title="Rendered document"]');
  expect((await frame.boundingBox())!.x).toBe(272);
});

test("Full width lifts the cap of the column of a document", async ({
  page,
  bochord,
}) => {
  const document = await bochord.createDocument(uniqueName("Width"), HTML);
  await page.goto(`/app/d/${document.id}`);
  const main = renderedDocument(page).locator("main");
  await expect(main).toBeVisible();
  expect((await main.boundingBox())!.width).toBe(600);

  await page.goto("/app/profile");
  await page.getByRole("button", { name: "Full width" }).click();
  await page.goto(`/app/d/${document.id}`);
  await expect.poll(async () => (await main.boundingBox())!.width).toBeGreaterThan(900);
  // The source of the document stays as its author wrote it.
  expect(await main.getAttribute("style")).toBeNull();
});
