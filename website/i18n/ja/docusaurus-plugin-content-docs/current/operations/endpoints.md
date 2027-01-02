# ヘルスチェックとメタデータの endpoint

```text
GET /openapi.json              OpenAPI 2.0（Swagger 2.0）の定義
GET /api-docs                  Swagger UI
GET /commit.txt                build の revision（BOCHORD_COMMIT_SHA で設定。canary デプロイに使える）
GET /livez                     生存確認の JSON: {"status":"ok"}
GET /readyz                    準備完了の JSON。依存先の確認を含む
GET /.well-known/bochord.json   この環境の discovery
```
