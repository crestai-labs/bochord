# 本番環境のチェックリスト

- [ ] `BOCHORD_APP_ORIGIN` と `BOCHORD_RENDER_ORIGIN` が別々の hostname で、表示用の origin が wildcard（`https://*.render.example.com`）である
      （起動時に検査する）。`BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN` は設定しない。
- [ ] すべて HTTPS にする（TLS は proxy / ingress で終端）。
- [ ] `SESSION_SECRET` を新しい 32 バイト以上の値に替え、secret manager に保存する。
- [ ] IdP に登録した OAuth/OIDC の redirect URI が `BOCHORD_APP_ORIGIN` と一致する。
- [ ] Postgres のバックアップを設定する。
- [ ] blob ストレージの versioning と lifecycle rule を設定する。
- [ ] image に `BOCHORD_COMMIT_SHA` を埋め込み、`/commit.txt` が動作中の build を返すようにする。
- [ ] metrics の port（`BOCHORD_METRICS_PORT`、既定は `9090`）の `/metrics` を監視が収集する。この port は非公開に保ち、外部に公開しない。
