# Local dev stack (docker compose)

The repository ships a ready-made compose stack —
[`docker-compose.yml`](../../docker-compose.yml) — that runs the server together
with Postgres, versitygw (S3), and a Dex identity provider configured exactly
like the split-horizon example in
[Generic OIDC providers](sign-in.md#generic-oidc-providers) ([`dev/dex-config.yaml`](../../dev/dex-config.yaml)):

```bash
docker compose up
```

This pulls the latest published image. To run your local changes instead, use
`docker compose up --build`. Building needs Docker with Compose v2 and the
[Buildx](https://docs.docker.com/build/concepts/overview/#buildx) plugin, because
the Dockerfile uses BuildKit features. Docker Desktop and Docker's official
Engine packages include both. Distro packages may not: on Ubuntu or Debian, run
`sudo apt install docker-buildx`. Check with `docker buildx version`.

Open <http://localhost:8080> and sign in as `admin@example.com` / `password`.
The stack serves the app on `http://localhost:8080` and renders documents on
`http://127.0.0.1:8080` — the same listener, but a distinct browser origin, so
the sandboxing model matches production.

This stack is for development and evaluation only: Dex uses a static dev user
and fixed secrets. Production deployments configure a real identity provider
([Configure sign-in](sign-in.md)) and bring their own Postgres and S3.

`make e2e` (a wrapper around [`scripts/e2e.sh`](../../scripts/e2e.sh)) boots the
stack and runs a non-interactive end-to-end test: OIDC login, service
accounts, CLI push/pull, comments, sharing, folders, sandboxed rendering, and
the KV events stream. `scripts/e2e.sh down` removes the stack and its volumes.

## Use your own Postgres and object storage

To point the compose stack at external services, put a
`docker-compose.external.yml` next to `docker-compose.yml`. Git ignores this
file, so its credentials stay out of commits:

```yaml
services:
  bochord:
    environment:
      DATABASE_URL: postgres://bochord:...@db.example.com:5432/bochord?sslmode=require
      BLOB_BUCKET: bochord-documents
      BLOB_REGION: us-east-1
      BLOB_ENDPOINT: "" # empty for AWS S3, else the MinIO or R2 URL
      BLOB_FORCE_PATH_STYLE: "false" # "true" for most non-AWS storage
      BLOB_ACCESS_KEY_ID: ...
      BLOB_SECRET_ACCESS_KEY: ...
    depends_on: !override # Compose 2.24.4 or later
      dex:
        condition: service_healthy
```

Then run
`docker compose -f docker-compose.yml -f docker-compose.external.yml up bochord`.
Compose starts only bochord and Dex, not the bundled Postgres and versitygw.
Other `docker compose` commands, such as `make e2e`, do not read this file.
For production, also replace Dex and the dev secrets, or use [Docker](docker.md).
