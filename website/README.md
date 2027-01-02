# Documentation site

The [Docusaurus](https://docusaurus.io/) site of Bochord's documentation. Its pages are the Markdown in [`docs/`](../docs/), read in place, so a document is edited there. Each push to `main` publishes it to <https://crestai-labs.github.io/bochord/> (`.github/workflows/site.yml`).

```sh
npm --prefix website ci      # once
npm --prefix website start   # dev server at http://localhost:3000/bochord/
make site                    # type-check and build into website/build; a broken link or anchor fails it
```

## Layout

- `docusaurus.config.ts`: the site and its menus
- `sidebars.ts`: one sidebar per menu. A new document is added here
- `plugins/include.ts`: shows a section of a file outside `docs/`, such as the quickstart of the README, where a page has `<!-- include: ../README.md#quickstart -->`. After a change to such a file, restart the dev server
- `plugins/repository-links.ts`: points links to repository files outside the site at GitHub
- `src/`: the top page and the styles

Images come from `docs/assets/`. `docs/proposals/` is not on the site. A `.md` file is read as CommonMark, the way GitHub renders it. `docs/cli/commands.md` is generated from the CLI by `make cli-reference`.

## Adding a language

English is the default. To add a language, add it to `i18n.locales` in `docusaurus.config.ts`, and place each translated page at the path of its original under `docs/`:

```text
website/i18n/<locale>/docusaurus-plugin-content-docs/current/operations/sign-in.md
```

A translation keeps the relative links of its original and the anchors of its headings (`## 段 {#stages}`). A page without a translation shows the English. `npm --prefix website run docusaurus write-translations -- --locale <locale>` writes the files for the strings of the menus and the theme.
