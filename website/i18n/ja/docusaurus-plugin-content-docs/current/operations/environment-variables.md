# 環境変数

## 必須 {#required}

| 変数                           | 用途                                                                                                                                                                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                 | Postgres の接続文字列。無効にしない限り、起動時に migration を自動で実行する。                                                                                                                                                                      |
| `BLOB_BUCKET`                  | HTML のバージョンを保存する、S3 互換の bucket の名前。                                                                                                                                                                                              |
| `BOCHORD_APP_ORIGIN`           | Web UI を配信する公開 URL。配信する `index.html` にも埋め込み、frontend がそのままコピーして使える command（CLI、curl、エージェントへの prompt）を表示できるようにする。                                                                            |
| `BOCHORD_RENDER_ORIGIN`        | アップロードされた HTML を sandbox で表示する公開 URL。wildcard（`https://*.render.example.com`）を使うと、文書ごとに専用の hostname が付く。`BOCHORD_APP_ORIGIN` の hostname の外に置く必要がある（`BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN` を参照）。 |
| `BOCHORD_RENDER_ALLOWED_HOSTS` | 任意。文書が読み込み、接続してよい hostname のカンマ区切り。設定しなければ、どの host も許す。[必要なもの](requirements.md)の表示用の origin の説明を参照。                                                                                         |
| `BOCHORD_RENDER_SCRIPTS`       | 任意。`per-document`（既定）は、運用者が `bochord-server docs allow-scripts` で許可した文書を除き、script なしで文書を表示する。`allow` は、すべての文書の script を動かす。                                                                        |
| `SESSION_SECRET`               | セッションの署名の鍵。32 バイト以上の乱数。                                                                                                                                                                                                         |

## ログイン（プロバイダーは 1 つだけ） {#sign-in-exactly-one-provider}

| 変数                                | 用途                                                                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_OAUTH_CLIENT_ID`            | Google の OAuth web client の ID。                                                                                                                                                                |
| `GOOGLE_OAUTH_CLIENT_SECRET`        | Google の OAuth web client の secret。                                                                                                                                                            |
| `BOCHORD_OIDC_ISSUER_URL`           | 汎用の OIDC プロバイダー（Okta、Entra ID、Keycloak、Dex など）の issuer の URL。endpoint は `/.well-known/openid-configuration` から見つける。                                                    |
| `BOCHORD_OIDC_CLIENT_ID`            | OIDC の client ID。                                                                                                                                                                               |
| `BOCHORD_OIDC_CLIENT_SECRET`        | OIDC の client secret。                                                                                                                                                                           |
| `BOCHORD_OIDC_PROVIDER_NAME`        | 任意。ログインのボタンに出す名前。既定は `SSO`（Google の組を使う場合は `Google`）。                                                                                                              |
| `BOCHORD_OIDC_INTERNAL_ISSUER_URL`  | 任意。ブラウザから見た issuer と違う場合の、server 側から見た IdP の base URL（docker compose など）。                                                                                            |
| `BOCHORD_OIDC_PREVIOUS_ISSUER_URLS` | 任意。この環境が以前使っていた issuer の URL のカンマ区切り。そのどれかで同じ `sub` を持つユーザーは、アカウントを引き継ぐ。[汎用の OIDC プロバイダー](sign-in.md#generic-oidc-providers)を参照。 |

`GOOGLE_OAUTH_*` の組か `BOCHORD_OIDC_*` の変数のどちらか一方を設定し、両方は設定しません。登録する redirect URI は、Google では `<BOCHORD_APP_ORIGIN>/v1/auth/google/callback`、それ以外では `<BOCHORD_APP_ORIGIN>/v1/auth/oidc/callback` です。

## 任意 {#optional}

| 変数                                      | 既定値      | 用途                                                                                                                                                                                                          |
| ----------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOCHORD_PORT`                            | `8080`      | アプリと API を公開する port。                                                                                                                                                                                |
| `BOCHORD_METRICS_PORT`                    | `9090`      | `/metrics` を配信する、別の listener の port。非公開に保ち（内部の network から収集する）、公開の domain を割り当てない。                                                                                     |
| `BOCHORD_MIGRATE`                         | `true`      | 起動時にデータベースの migration を実行する。`false` で省く。                                                                                                                                                 |
| `BOCHORD_DEFAULT_DOC_PERMISSION`          | `private`   | 文書の作成時に適用する、server 全体の共有の既定値。`viewer`、`commenter`、`editor`、`private`（アクセス権を与えない）のいずれか。リクエストは、form の `default_permission` で文書ごとに上書きできる。        |
| `BOCHORD_LABELS_ENABLED`                  | `false`     | `true` で文書のラベルを有効にする。ラベルの API、検索の `label:`、UI のラベルが使える。                                                                                                                       |
| `BOCHORD_KV_EVENTS_MODE`                  | `auto`      | `auto`、`notify`、`poll` のいずれか。文書の KV の stream が、保存されたイベントを見つける方法を決める。                                                                                                       |
| `BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL` | なし        | 専用の LISTEN の接続に使う、同じデータベースへの直接の、または session pooling の URL。transaction pooling の endpoint は使わない。                                                                           |
| `BOCHORD_APPROVAL_WEBHOOK_URL`            | なし        | [承認のイベント](approval-events.md)を受け取る Webhook。設定しなければ送らない。                                                                                                                              |
| `BOCHORD_APPROVAL_WEBHOOK_SECRET`         | なし        | 承認のイベントに署名する、32 バイト以上の乱数。URL を設定するときは必須。                                                                                                                                     |
| `BOCHORD_PREVIOUS_ORIGINS`                | なし        | この環境が以前使っていたアプリの origin のカンマ区切り。そこへのリクエストは `BOCHORD_APP_ORIGIN` の同じ path に恒久的に redirect し、CLI は新しい URL を保存する。これらの host も server に届くようにする。 |
| `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN`      | `false`     | `true` で、アプリと表示用の origin が同じ hostname でも許す。文書がアプリに対して script を動かせるので、安全ではない。本番環境では使わない。                                                                 |
| `BOCHORD_COMMIT_SHA` / `COMMIT_SHA`       | なし        | `/commit.txt` で返す build の revision。                                                                                                                                                                      |
| `BOCHORD_ORG_DOMAINS`                     | なし        | 組織の domain のカンマ区切り。必須。ログインできる人を制限する。                                                                                                                                              |
| `BOCHORD_ORG_NAME`                        | なし        | 共有の UI に出す組織の名前（例: "Anyone in Acme"）。                                                                                                                                                          |
| `BOCHORD_ADMIN_EMAILS`                    | なし        | この環境の[管理者](administrators.md)のメールアドレスのカンマ区切り。設定しなければ、管理者はいない。                                                                                                         |
| `BLOB_REGION`                             | `us-east-1` | S3 client の AWS region。                                                                                                                                                                                     |
| `BLOB_ENDPOINT`                           | なし        | 独自の S3 の endpoint（MinIO、R2 など）。                                                                                                                                                                     |
| `BLOB_ACCESS_KEY_ID`                      | なし        | AWS SDK の既定の認証情報の探索を上書きする。                                                                                                                                                                  |
| `BLOB_SECRET_ACCESS_KEY`                  | なし        | AWS SDK の既定の認証情報の探索を上書きする。                                                                                                                                                                  |
| `BLOB_FORCE_PATH_STYLE`                   | `false`     | MinIO と、AWS 以外の S3 の実装の多くでは `true` にする。                                                                                                                                                      |

`BOCHORD_KV_EVENTS_MODE=auto` は、`BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL` を明示的に設定したときだけ `LISTEN/NOTIFY` を試みます。この URL が無ければ、まとめて行う polling を使います。listener の URL は、同じデータベースに直接、または session pooling を通して届く必要があります。通常の `DATABASE_URL` は、query と通知の送信に別の経路を使ってもかまいません。

文書ごとの同じ stream は、文書、コメント、閲覧状況のイベントも運びます。リクエストをどの replica が受けても、開いている画面はコメントを更新し、新しいバージョンを知り、他に誰が見ているかを表示します。閲覧状況の行は 10 分で期限が切れるので、見ている時間が延びてもイベントの表は大きくなりません。

他の人のカーソルも同じ stream を使いますが、保存はしません。各カーソルは、その人の画面の中心も運ぶので、他の人がその表示を追えます。/ の後に入力する、100 文字までのカーソルのチャットのメッセージも運びます。`notify` では、ポインターの位置のまとまりが、通知としてすべての replica に届きます。`poll` では、同じ replica につながっている人のカーソルだけが見えます。そのため、replica を 2 つ以上動かすときは `notify` を使ってください。

文書のページは、開いている文書ごとに 1 つの WebSocket を `GET /v1/documents/{id}/live` に張ります。これは、stream のイベントをページに、見ている人の閲覧状況とカーソルを server に運びます。接続が開いている間、server はその人を閲覧者の一覧に載せます。`GET /v1/documents/{id}/kv/events` の SSE の stream と、閲覧状況とカーソルを送る POST の route は、古いページと他の client のために残しています。bochord の前に置く proxy は、WebSocket の upgrade を通す必要があります。Traefik と ingress-nginx は、既定で通します。server は各接続に 25 秒ごとに ping を送るので、idle timeout が 60 秒以上なら接続は開いたままです。

`notify` は、LISTEN を確認できなければ起動に失敗します。listener の URL を優先し、無ければ `DATABASE_URL` を使います。後者は、接続がセッションの状態を保つことを運用者が明示的に保証するものです。`poll` は listener を開きません。使えるデータベースの経路が PgBouncer の transaction pooling だけなら、`poll` を使ってください。

`BLOB_ACCESS_KEY_ID` と `BLOB_SECRET_ACCESS_KEY` を省くと、AWS SDK の既定の認証情報の探索を使います（IRSA、instance profile、共有の config など）。
