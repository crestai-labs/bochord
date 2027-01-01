# Upgrading

Postgres migrations are applied automatically at startup unless
`BOCHORD_MIGRATE=false`. The Docker image honors this. To
roll back, deploy the previous image tag and pre-apply any matching
down-migration manually if needed; the binary does not auto-rollback.

## Rolling deploy to the release with live editing

Migration 44 makes an edit an operation in a log, and a version a checkpoint.
After it, a server of the release before cannot save a version:
`versions.seq` has no default, so its insert fails and no version is saved.
That server would otherwise save a stale snapshot and remove text that people
typed. Thus the order of the deploy matters:

1. If you set `BOCHORD_MIGRATE=false`, apply the migrations first.
2. Deploy the new server image. The first new server applies the migration
   when it starts. The image also carries the CLI of the same release (see
   [The CLI ships with the server](../releasing.md#the-cli-ships-with-the-server)).
3. Let the rollout replace every old server with no pause. Keep this window
   short.

While old and new servers run side by side:

- A create, a push or an upload that reaches an old server fails with a
  server error (500). The agent or the person sends it again.
- Typing that reaches an old server gets 404. The browser sends the text
  again by itself, and no typed text is lost.
- A page or a pull that an old server serves can miss the newest typing.
- A reader whose page asks an old server for changes can see the "no access"
  page. A reload shows the document.

To roll back to the release before, apply the down migrations of this
release (45 to 34) before you deploy the earlier image. The down migration of
44 refuses while a version is open. The servers seal a version 10 minutes
after its last edit, so apply it when nobody edited for that time.
