# Publish and update documents

This guide needs the CLI, signed in to your server: see the [Quickstart](../quickstart.md). All flags are in [Commands](../cli/commands.md#bochord-docs).

## Write one HTML file

A document is a single HTML file. The authoring rules, such as how to embed images and follow the reader's light or dark theme, come with the CLI:

```sh
bochord guidelines
```

A page with local stylesheets, images and scripts has to be packed into one file first:

```sh
bochord inline site/index.html -o report.html
```

## Create the document

```sh
bochord docs create report.html --title "Agent report" --folder-id fld_123
```

The command prints the URL of the document. `bochord folders list` shows the folder IDs. Use `--personal` in place of `--folder-id` to put the document in your My project.

## Share it

```sh
bochord docs grants add doc_123 --to alice@example.com --role commenter
bochord docs grants add doc_123 --everyone --role viewer
```

## Push a new version

Pull the document first, edit that file, and push it:

```sh
bochord docs pull doc_123 --out report.html
# edit report.html
bochord docs push doc_123 report.html --summary "Update findings"
```

The pull records which state of the document the file holds, and a push of a file without that record is refused. When other people changed other text after your pull, the server merges your push with their edits and the CLI writes the result into your file. When they changed the same text, the push is refused: pull again, and make your change again.

## Change a few words

`docs edit` replaces exact text and leaves the rest of the document as it is, so comments elsewhere stay in place:

```sh
bochord docs edit doc_123 --old "TTL of 10 minutes" --new "TTL of 5 minutes"
```

The old text must occur exactly once. Add the words around it, or pass `--all` to replace every occurrence.
