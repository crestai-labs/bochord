import { expect, renderedDocument, test, uniqueName } from "./fixtures";

const HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Column</title>
<style>main{max-width:600px;margin:0 auto}</style></head>
<body><main><h1>Column</h1><p>The text of a narrow column.</p></main></body></html>`;

test("the sidebar of a document lists the documents beside it", async ({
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

test("the tree shows the project of the document only, and switches to another", async ({
  page,
  bochord,
}) => {
  const [here, there] = [uniqueName("Here"), uniqueName("There")];
  const [hereProject, thereProject] = [
    await bochord.createFolder(here),
    await bochord.createFolder(there),
  ];
  const sub = await bochord.createFolder("Sub", hereProject.id);
  const document = await bochord.createDocument(`${here} doc`, HTML, sub.id);
  const beside = await bochord.createDocument(`${here} beside`, HTML, hereProject.id);
  const other = await bochord.createDocument(`${there} doc`, HTML, thereProject.id);

  await page.goto(`/app/d/${document.id}`);
  await page.getByRole("button", { name: "Documents" }).click();
  const sidebar = page.getByRole("complementary", { name: "Documents" });
  const tree = (name: string) => sidebar.getByRole("navigation", { name, exact: true });
  await expect(tree(here).getByRole("link", { name: `${here} doc` })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(sidebar.getByRole("link", { name: there })).toHaveCount(0);

  // A document of the project opens from the tree, as before.
  await tree(here)
    .getByRole("link", { name: `${here} beside` })
    .click();
  await expect(page).toHaveURL(new RegExp(`/app/d/${beside.id}$`));

  await sidebar.getByRole("button", { name: /Switch project/ }).click();
  await page.getByRole("menuitem", { name: there, exact: true }).click();
  await expect(sidebar.getByRole("link", { name: here })).toHaveCount(0);
  await tree(there)
    .getByRole("link", { name: `${there} doc` })
    .click();
  await expect(page).toHaveURL(new RegExp(`/app/d/${other.id}$`));
  await expect(tree(there)).toBeVisible();

  await sidebar.getByRole("button", { name: /Switch project/ }).click();
  await page.getByRole("menuitem", { name: "All projects" }).click();
  for (const name of [here, there])
    await expect(
      tree("Projects").getByRole("link", { name, exact: true }),
    ).toBeVisible();
});

test("a wider setting raises the cap of the column of a document, by steps", async ({
  page,
  bochord,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const document = await bochord.createDocument(uniqueName("Width"), HTML);
  await page.goto(`/app/d/${document.id}`);
  const main = renderedDocument(page).locator("main");
  await expect(main).toBeVisible();
  expect((await main.boundingBox())!.width).toBe(600);

  for (const [setting, width] of [
    ["Medium", 960],
    ["Wide", 1280],
  ] as const) {
    await page.goto("/app/settings/profile");
    await page.getByRole("button", { name: setting }).click();
    await page.goto(`/app/d/${document.id}`);
    await expect.poll(async () => (await main.boundingBox())!.width).toBe(width);
  }
  await page.goto("/app/settings/profile");
  await page.getByRole("button", { name: "Full", exact: true }).click();
  await page.goto(`/app/d/${document.id}`);
  await expect
    .poll(async () => (await main.boundingBox())!.width)
    .toBeGreaterThan(1500);
  // The source of the document stays as its author wrote it.
  expect(await main.getAttribute("style")).toBeNull();
});

const WIDE = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Wide</title>
<style>body{margin:16px}.fig{overflow-x:auto}.fig svg{width:100%;min-width:900px}
.eq{display:block;width:700px;height:40px;background:#ccc}</style></head>
<body><h1>Wide</h1>
<div class="fig"><svg viewBox="0 0 900 300"><rect width="900" height="300" fill="#8bd"/></svg></div>
<p>See https://example.com/a-very-long-address-with-no-place-to-break-it-anywhere-in-the-whole-line-of-text-at-all</p>
<div id="text">Before <span><span class="eq" id="eq"></span></span> after.</div>
</body></html>`;

test("a phone keeps a wide document in its frame", async ({ page, bochord }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const document = await bochord.createDocument(uniqueName("Phone"), WIDE);
  await page.goto(`/app/d/${document.id}`);
  const doc = renderedDocument(page);
  await expect(doc.getByRole("heading")).toBeVisible();
  // The page has nothing to move sideways.
  await expect
    .poll(() =>
      doc.locator("html").evaluate((html) => html.scrollWidth - html.clientWidth),
    )
    .toBe(0);
  // The figure shrinks to its box, and the equation scrolls in its own.
  const box = (await doc.locator(".fig").boundingBox())!;
  expect((await doc.locator("svg").boundingBox())!.width).toBeLessThanOrEqual(
    box.width,
  );
  expect(
    await doc.locator("#eq").evaluate((eq) => {
      const holder = eq.parentElement!;
      return holder.scrollWidth > holder.clientWidth;
    }),
  ).toBe(true);
  expect(
    await doc.locator("#text").evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBe(0);
});
