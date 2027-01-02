# 承認のイベント

`BOCHORD_APPROVAL_WEBHOOK_URL` と `BOCHORD_APPROVAL_WEBHOOK_SECRET` を設定すると、承認の変化を別のシステムに送れます。たとえば、承認者ごとにレビューのタスクを作るタスク管理のシステムに送れます。変化があるたびに、その変更と同じデータベースのトランザクションの中で、イベントを 1 件書き込みます。worker がイベントを JSON で POST し、Webhook が 2xx を返すとイベントを削除します。

| `type`                     | 発生するとき                                                     |
| -------------------------- | ---------------------------------------------------------------- |
| `approval.requested`       | オーナーが誰かに承認を依頼した                                   |
| `approval.removed`         | オーナーが承認者を外した、または承認者が読む権限を失った         |
| `approval.approved`        | 承認者が承認した                                                 |
| `approval.rejected`        | 承認者が却下した                                                 |
| `approval.revoked`         | 承認者が自分の判断を取り消した                                   |
| `approval.version_created` | 承認者のいる文書の、現在のバージョンが変わった（下の説明を参照） |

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

`version` は変更後の文書の現在のバージョン、`status` と `summary` はその承認の状態です。`approval.version_created` には `approver` がありません。`note`、`status`、各 `name` は、空のときは省かれます。ブラウザで編集中のバージョンには `version.sha256` がありません。内容がまだ確定していないからです。

`approval.version_created` は、push、アップロード、API での編集、復元のときに発生します。ブラウザで編集を始めたときにも発生します。編集を始めると、判断の付いていない新しいバージョンができるからです。編集の結果が始める前のテキストに戻ったときは、前のバージョンが判断ごと現在のバージョンに戻り、その `status` でもう一度イベントが発生します。

各リクエストには、[Standard Webhooks](https://www.standardwebhooks.com/) の形式で 3 つのヘッダーが付きます。

- `webhook-id`: イベントの `id`。同じイベントが 2 回以上届くことがあるので、重複を捨てるのに使います。
- `webhook-timestamp`: リクエストを送った時刻の Unix 秒。
- `webhook-signature`: `v1,` に続けて、`<webhook-id>.<webhook-timestamp>.<body>` の HMAC-SHA256 を base64 で表したもの。鍵は secret のバイト列です。受け取ったままの body に対して計算し、定数時間で比較し、古い timestamp は拒否してください。

失敗したリクエスト（エラー、10 秒でのタイムアウト、2xx 以外の status）は、2 秒後に再試行します。その後は間隔を 2 倍ずつ、最大 1 時間まで延ばします。7 日たっても届かないイベントは、エラーのログを残して破棄します。再試行の後は、イベントの届く順序が前後することがあります。1 つの文書のイベントは `sequence` で並べてください。1 つの文書への変更は順番に処理されるので、番号の大きいほうが後の変更です。同じ note で同じ判断を繰り返しても、イベントは送りません。
