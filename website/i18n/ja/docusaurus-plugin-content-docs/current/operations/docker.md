# Docker

image は、ソースから build するか、build 済みのものを GitHub Container Registry から pull します。build には Buildx plugin が必要です（[ローカルの開発環境](docker-compose.md)を参照）。pull には要りません。

```bash
# 手元で build する
docker build -t bochord:local .

# build 済み（tag の付いたリリースごとに公開。linux/amd64 と linux/arm64）
docker pull ghcr.io/crestai-labs/bochord:latest
```

本番環境では、`:latest` ではなく、正確なバージョン（`ghcr.io/crestai-labs/bochord:0.1.0`）か digest を指定してください。使えるバージョンは[リリースのページ](https://github.com/crestai-labs/bochord/releases)にあります。

自分の Postgres と S3 互換のストレージにつないで動かします。[`.env.example`](../../.env.example) を `.env` にコピーし、値を埋めて渡します。

```bash
docker run --rm -p 8080:8080 --env-file .env \
  ghcr.io/crestai-labs/bochord:latest
```

<http://localhost:8080> を開きます。すべての変数は `.env.example` にあり、[環境変数](environment-variables.md)でも説明しています。

本番環境では、TLS を終端する reverse proxy（nginx、Caddy、Cloudflare、ALB など）の後ろに bochord を置き、`BOCHORD_APP_ORIGIN` と `BOCHORD_RENDER_ORIGIN` に公開用の HTTPS の URL を設定します。
