# Docker

Build the image from source, or pull the prebuilt image from GitHub Container Registry.
Building needs the Buildx plugin (see [Local dev stack](docker-compose.md));
pulling does not.

```bash
# Build locally
docker build -t bochord:local .

# Prebuilt (published for every tagged release, linux/amd64 and linux/arm64)
docker pull ghcr.io/crestai-labs/bochord:latest
```

Pin an exact version (`ghcr.io/crestai-labs/bochord:0.1.0`) or digest in production
rather than `:latest`. Available versions are listed on the
[releases page](https://github.com/crestai-labs/bochord/releases).

Run it, pointing at your Postgres and S3-compatible storage. Copy
[`.env.example`](../../.env.example) to `.env`, fill it in, and pass it through:

```bash
docker run --rm -p 8080:8080 --env-file .env \
  ghcr.io/crestai-labs/bochord:latest
```

Open <http://localhost:8080>. See `.env.example` for every variable;
[Environment variables](environment-variables.md) documents them too.

For production, sit bochord behind a TLS-terminating reverse proxy (nginx,
Caddy, Cloudflare, ALB, etc.) and set `BOCHORD_APP_ORIGIN` / `BOCHORD_RENDER_ORIGIN` to
the public HTTPS URLs.
