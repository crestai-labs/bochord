import { expect, renderedDocument, test, uniqueName } from "./fixtures";

// A deployment that sets scripts per document (SLASHDOCS_RENDER_SCRIPTS, the
// default) renders a document without its scripts: nothing in the document
// runs or loads from another host, and comments still work. The suite runs
// with SLASHDOCS_RENDER_SCRIPTS=allow, so these tests need
// SLASHDOCS_E2E_STATIC=1 and a server in the per-document mode.
test.skip(!process.env.SLASHDOCS_E2E_STATIC, "needs a server that renders without scripts");

const OUTSIDE = "http://outside.invalid";

function documentHTML(title: string) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8"><title>${title}</title>
    <style>
      body { background: url(${OUTSIDE}/css); }
      #intro { color: rgb(1, 2, 3); }
    </style>
    <script>document.addEventListener("DOMContentLoaded", () => { document.getElementById("out").textContent = "script ran"; });</script>
  </head>
  <body onload="document.getElementById('out').textContent = 'onload ran'">
    <h1>${title}</h1>
    <p id="intro" onclick="this.textContent = 'onclick ran'">Write the notes.</p>
    <p id="out">no script</p>
    <img src="${OUTSIDE}/img" alt="">
    <img src="x" onerror="document.getElementById('out').textContent = 'onerror ran'" alt="">
    <a id="js" href="javascript:void(document.getElementById('out').textContent = 'javascript: ran')">link</a>
    <details><summary>More</summary><p>Folded words.</p></details>
  </body>
</html>`;
}

test("a document renders without its scripts and loads nothing from outside", async ({
  page,
  slashdocs,
}) => {
  // A request that the policy blocks never gets to the network, so it never
  // gets to this route.
  const outside: string[] = [];
  await page.route(`${OUTSIDE}/**`, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  const title = uniqueName("Static");
  const document = await slashdocs.createDocument(title, documentHTML(title));
  await page.goto(`/app/d/${document.id}`);
  const doc = renderedDocument(page);
  await expect(doc.locator("h1")).toHaveText(title);
  // The styles of the document apply.
  await expect(doc.locator("#intro")).toHaveCSS("color", "rgb(1, 2, 3)");
  await doc.locator("#js").click();
  await doc.locator("summary").click();
  await expect(doc.getByText("Folded words.")).toBeVisible();
  await expect(doc.locator("#out")).toHaveText("no script");
  await expect(doc.locator("#intro")).toHaveText("Write the notes.");
  expect(outside).toEqual([]);
});

test("a reader comments on a document that renders without its scripts", async ({
  page,
  slashdocs,
}) => {
  const title = uniqueName("Static comment");
  const document = await slashdocs.createDocument(title, documentHTML(title));
  await page.goto(`/app/d/${document.id}`);
  await page.getByRole("button", { name: "Comments", exact: true }).click();
  await page.getByRole("button", { name: "Comment on a spot" }).click();
  await renderedDocument(page).locator("#intro").click();
  const field = page
    .getByRole("dialog", { name: "New comment" })
    .getByPlaceholder("Add a comment…");
  await field.fill("Words on a static document");
  await field.press("Enter");
  const thread = page.getByRole("dialog", { name: "Comment thread" });
  await expect(thread.getByText("Words on a static document", { exact: true })).toBeVisible();
  await expect(renderedDocument(page).locator("#intro")).toHaveText("Write the notes.");

  // The thread is there after a reload, on the same words.
  await page.reload();
  await page.getByRole("button", { name: "Comments", exact: true }).click();
  await expect(page.getByText("Words on a static document").first()).toBeVisible();
});
