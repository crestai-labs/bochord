# Approval events

Set `BOCHORD_APPROVAL_WEBHOOK_URL` and `BOCHORD_APPROVAL_WEBHOOK_SECRET` to
send approval changes to another system, for example a task tracker that files
a review task for each approver. Each change writes one event in the database
transaction of the change. A worker posts the event as JSON and deletes it when
the webhook answers with a 2xx status.

| `type`                     | When                                                                     |
| -------------------------- | ------------------------------------------------------------------------ |
| `approval.requested`       | The owner asks someone to approve                                        |
| `approval.removed`         | The owner removes an approver, or an approver loses read access          |
| `approval.approved`        | An approver approves                                                     |
| `approval.rejected`        | An approver rejects                                                      |
| `approval.revoked`         | An approver revokes their decision                                       |
| `approval.version_created` | The current version of a document that has approvers changes (see below) |

```json
{
  "id": "evt_…",
  "type": "approval.rejected",
  "sequence": 42,
  "created_at": "2026-11-01T12:00:00.000000Z",
  "document": {
    "id": "doc_…",
    "title": "Launch plan",
    "url": "https://bochord.example.com/app/d/doc_…"
  },
  "version": { "id": "ver_…", "number": 3, "sha256": "…" },
  "approver": {
    "type": "user",
    "id": "usr_…",
    "email": "reviewer@example.com",
    "name": "Reviewer"
  },
  "actor": {
    "type": "user",
    "id": "usr_…",
    "email": "reviewer@example.com",
    "name": "Reviewer"
  },
  "note": "Needs a rollback plan.",
  "status": "rejected",
  "summary": { "total": 2, "approved": 1, "rejected": 1, "pending": 0 }
}
```

`version` is the document's current version after the change, and `status` and
`summary` are its approval state. `approver` is absent on
`approval.version_created`; `note`, `status` and the names are absent when
empty. `version.sha256` is absent while people edit that version in the
browser: its content is not fixed yet.

`approval.version_created` comes for a push, an upload, an API edit and a
restore. It also comes when people start to edit in the browser, which makes a
new version with no decisions. When their edits end on the text where they
started, the version before is the current one again, with its decisions, and
the event comes again with that status.

Each request has three headers, in the
[Standard Webhooks](https://www.standardwebhooks.com/) layout:

- `webhook-id`: the event `id`. Delivery is at least once, so use it to drop
  duplicates.
- `webhook-timestamp`: Unix seconds when the request was sent.
- `webhook-signature`: `v1,` and the base64 HMAC-SHA256 of
  `<webhook-id>.<webhook-timestamp>.<body>`, keyed with the secret bytes.
  Compute it over the raw body, compare in constant time, and refuse old
  timestamps.

A failed request (an error, a timeout after 10 seconds, or a non-2xx status)
is tried again after 2 seconds, then after double the delay, up to one hour.
Events still undelivered after seven days are dropped with an error log.
Events can arrive out of order after a retry. Order the events of one document
by `sequence`: the changes to a document take turns, so a higher number is a
later change. A repeated decision with the same note sends no event.
