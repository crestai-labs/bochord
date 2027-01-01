# Storage notes

`bochord` stores uploaded HTML versions in blob storage and metadata,
comments, grants, sessions, and OAuth state in Postgres. Each create makes a version, and so does each push,
upload, API edit or restore that changes the content. Typing in the browser makes
no version: each edit is an operation, and Postgres keeps the operations in a
log (`document_ops`). While people type, the newest version is open. Its blob
is a snapshot, and the operations after it complete it. A server seals the
open version 10 minutes after the last operation, or before the next push,
upload, API edit, restore or approval. A sealed version is immutable. Thus one
sitting of typing, by one person or by several, is one version. The log drops
the text of an operation 10 minutes after the seal, and the operation when it
is 7 days old. The UI shows the versions as the document's history. To find the source of
an edit by position, the render adds a `data-bochord-source` attribute to
each element of the document. The stored HTML never contains it.

For search, Postgres also keeps the visible text of each new version. After an
upgrade from a release without content search, every server reads the older
current versions from blob storage in the background and indexes them. Until a
document is indexed, search matches its title only.

For v1, each document should be one self-contained HTML file. If a
document needs images, embed them as data URLs:

```html
<img src="data:image/png;base64,..." alt="diagram" />
```
