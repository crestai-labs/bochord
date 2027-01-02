# ローカルの開発環境（docker compose）

リポジトリには、すぐに使える compose の構成 [`docker-compose.yml`](../../docker-compose.yml) があります。server を、Postgres、versitygw（S3）、ID プロバイダーの Dex と一緒に動かします。Dex の設定（[`dev/dex-config.yaml`](../../dev/dex-config.yaml)）は、[汎用の OIDC プロバイダー](sign-in.md#generic-oidc-providers)にある、server とブラウザで URL が違う例と同じです。

```bash
docker compose up
```

これは、公開されている最新の image を pull します。手元の変更を動かすには、`docker compose up --build` を使います。build には、Compose v2 と [Buildx](https://docs.docker.com/build/concepts/overview/#buildx) plugin の入った Docker が必要です。Dockerfile が BuildKit の機能を使うからです。Docker Desktop と、Docker 公式の Engine の package には両方が入っています。ディストリビューションの package には入っていないことがあります。Ubuntu や Debian では `sudo apt install docker-buildx` を実行してください。`docker buildx version` で確かめられます。

<http://localhost:8080> を開き、`admin@example.com` / `password` でログインします。アプリは `http://localhost:8080` で配信し、文書は `http://127.0.0.1:8080` で表示します。listener は同じですが、ブラウザにとっては別の origin なので、sandbox の仕組みは本番環境と同じになります。

この構成は、開発と評価のためだけのものです。Dex は固定の開発用ユーザーと固定の secret を使います。本番環境では、実際の ID プロバイダーを設定し（[ログインの設定](sign-in.md)）、自分の Postgres と S3 を用意します。

`make e2e`（[`scripts/e2e.sh`](../../scripts/e2e.sh) を呼ぶもの）は、この構成を起動し、対話なしの end-to-end test を実行します。対象は、OIDC でのログイン、サービスアカウント、CLI の push と pull、コメント、共有、フォルダ、sandbox での表示、KV のイベントの stream です。`scripts/e2e.sh down` は、この構成と volume を削除します。

## 自分の Postgres と object storage を使う {#use-your-own-postgres-and-object-storage}

compose の構成を外部のサービスにつなぐには、`docker-compose.yml` の隣に `docker-compose.external.yml` を置きます。Git はこのファイルを無視するので、中の認証情報は commit に入りません。

```yaml
services:
  bochord:
    environment:
      DATABASE_URL: postgres://bochord:...@db.example.com:5432/bochord?sslmode=require
      BLOB_BUCKET: bochord-documents
      BLOB_REGION: us-east-1
      BLOB_ENDPOINT: "" # AWS S3 なら空。それ以外は MinIO や R2 の URL
      BLOB_FORCE_PATH_STYLE: "false" # AWS 以外のストレージの多くでは "true"
      BLOB_ACCESS_KEY_ID: ...
      BLOB_SECRET_ACCESS_KEY: ...
    depends_on: !override # Compose 2.24.4 以降
      dex:
        condition: service_healthy
```

次に、`docker compose -f docker-compose.yml -f docker-compose.external.yml up bochord` を実行します。Compose は bochord と Dex だけを起動し、同梱の Postgres と versitygw は起動しません。`make e2e` など、他の `docker compose` の command はこのファイルを読みません。本番環境では、Dex と開発用の secret も置き換えるか、[Docker](docker.md) を使ってください。
