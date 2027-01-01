# Self-hosting bochord

`bochord` ships as a single Go binary that embeds the web UI. You provide
Postgres, S3-compatible blob storage, and an OpenID Connect identity
provider (Google, Okta, Entra ID, Keycloak, Dex, ...).

This guide covers three deployment paths:

- [Docker](#docker)
- [Bare metal / systemd](#bare-metal--systemd)

It also documents [every environment variable](#environment-variables)
the binary understands.

## Requirements

- Postgres 14+
- S3-compatible object storage (AWS S3, MinIO, Cloudflare R2, etc.)
- An OIDC identity provider (a Google OAuth web client, or any OpenID
  Connect provider such as Okta, Entra ID, Keycloak, or Dex)
- A public HTTPS origin for production

Use **separate app and render origins**:

```text
BOCHORD_APP_ORIGIN=https://bochord.example.com
BOCHORD_RENDER_ORIGIN=https://*.render.bochord.example.com
```

The `*` gives each document a hostname of its own: the document `doc_abc`
renders on `https://d-abc.render.bochord.example.com`, and on no other
hostname. The browser's same-origin policy then keeps documents apart. A
document cannot read another document that its reader can open, and documents
share no `localStorage`. This needs a wildcard DNS record and a wildcard TLS
certificate for `*.render.bochord.example.com`. The `*` must be the whole
first label, and the app hostname must be outside the wildcard.

A render origin with no `*` is one origin for all documents. The server
starts with a warning: any document can then read every other document that
its reader has access to. Use it only where all authors trust each other.

The render origin serves uploaded HTML inside a sandboxed iframe. Putting
it on a different hostname isolates untrusted user-supplied HTML from your
authenticated application origin. A scheme or port difference is insufficient
because cookies are host-scoped. The server refuses to start when the two
hostnames match; local or throwaway setups can override this with
`BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN=true`, accepting that uploaded documents
can then script against the app origin.

By default a document can load resources from, and connect to, any host. To
keep documents from sending their contents elsewhere, set
`BOCHORD_RENDER_ALLOWED_HOSTS` to a comma-separated list of hostnames (for
example `fonts.googleapis.com,fonts.gstatic.com,cdn.jsdelivr.net`). Documents
can then still use inline scripts and styles and `data:`/`blob:` URLs, but
scripts, styles, fonts, images, media, frames, workers and `fetch`/WebSocket
connections are limited to those hosts and the render origin, and forms cannot
be submitted anywhere. Links still open normally.

By default a document renders without its scripts (`BOCHORD_RENDER_SCRIPTS`,
default `per-document`): only the scripts of bochord itself run in the render
frame. The document's own scripts, event handler attributes and `javascript:`
links do nothing, and the document cannot connect, submit a form or load a
frame. Its inline styles work, and it can load styles, fonts, images and media
from `data:` URLs and from the hosts of `BOCHORD_RENDER_ALLOWED_HOSTS`.
Comments work as before. A document whose reader needs its scripts (a chart
with a hover, a tab switch) gets them when the operator allows it:

```bash
bochord-server docs scripts                # documents whose scripts may run
bochord-server docs allow-scripts doc_abc
bochord-server docs deny-scripts doc_abc
```

The `docs` commands connect to `DATABASE_URL` directly, like the `users`
commands below. An allowed document renders under the rules of the paragraph
above this one. `BOCHORD_RENDER_SCRIPTS=allow` runs the scripts of every
document. The document KV API (`window.bochord`) and editing of
text that a script draws need the scripts of the document.

Direct visits to frontend pages on the render hostname redirect to the app
hostname. Tokenized `/v/...` and `/print/...` document routes continue to run
on the render hostname.

The app's own pages refuse to be framed (`X-Frame-Options: DENY`,
`frame-ancestors 'none'`) and set `Cross-Origin-Opener-Policy: same-origin`,
so a document cannot reach into the app through a frame or a window. Over
HTTPS the session cookie is `__Host-bochord_session`: a page on another
subdomain cannot plant it.

## Configure sign-in

bochord authenticates humans through OpenID Connect. Pick one provider:

- **Google** — set the classic `GOOGLE_OAUTH_CLIENT_ID` /
  `GOOGLE_OAUTH_CLIENT_SECRET` pair (walkthrough below).
- **Any other OIDC provider** — set `BOCHORD_OIDC_ISSUER_URL`,
  `BOCHORD_OIDC_CLIENT_ID`, and `BOCHORD_OIDC_CLIENT_SECRET`
  (see [Generic OIDC providers](#generic-oidc-providers)).

Set exactly one of the two; the server refuses to start with both.

bochord does not connect to LDAP directly. To sign in with an LDAP or Active
Directory account, use an OIDC provider with an LDAP connector, such as Dex
([LDAP connector](https://dexidp.io/docs/connectors/ldap/)) or Keycloak (user
federation), and configure it as a generic OIDC provider.

### Google, step by step (Google Cloud Console)

1. **Pick or create a project.** Go to
   [console.cloud.google.com](https://console.cloud.google.com/), open the
   project picker (top bar), and create a project (e.g. `bochord`) or select an
   existing one. Everything below lives inside this project.
2. **Configure the OAuth consent screen** (APIs & Services → OAuth consent
   screen). Choose the user type:
   - **Internal** — only accounts in your Google Workspace organization can
     sign in. This is the right choice for an `org` deployment (see below) and
     skips Google's app-verification review.
   - **External** — any Google account can sign in. Use this for a `public`
     deployment. While the app is in "Testing" only listed test users can log
     in; click **Publish app** to open it to everyone.

   Fill in the app name, support email, and developer contact. You do **not**
   need any sensitive/restricted scopes — bochord only reads basic profile and
   email, which are covered by the default non-sensitive scopes.

3. **Create the OAuth client** (APIs & Services → Credentials → Create
   credentials → OAuth client ID). Application type: **Web application**. Give
   it a name (e.g. `bochord web`).
4. **Add the authorized redirect URI** — this must exactly match your
   deployment's origin plus `/v1/auth/google/callback`:

   ```text
   https://bochord.example.com/v1/auth/google/callback
   ```

   For local testing also add:

   ```text
   http://localhost:8080/v1/auth/google/callback
   ```

   You can list multiple redirect URIs on one client (e.g. prod + local). The
   host must match `BOCHORD_APP_ORIGIN` exactly — scheme, host, and no trailing
   slash. (No "Authorized JavaScript origins" are required; bochord uses the
   server-side redirect flow.)

5. **Copy the credentials.** After creating the client, copy the **Client ID**
   and **Client secret** into `GOOGLE_OAUTH_CLIENT_ID` and
   `GOOGLE_OAUTH_CLIENT_SECRET` (or your secret store).

> With a single org domain, bochord automatically adds
> Google's `hd=<domain>` parameter to the sign-in URL so the account picker is
> pre-filtered to your Workspace domain. The email-domain check after login
> remains the actual gate.

### Generic OIDC providers

Any OpenID Connect provider that supports the authorization-code flow and
discovery (`/.well-known/openid-configuration`) works — Okta, Entra ID,
Keycloak, and Dex are all known-good. Create a confidential **web**
application at your IdP with the redirect URI:

```text
https://bochord.example.com/v1/auth/oidc/callback
```

then configure:

```text
BOCHORD_OIDC_ISSUER_URL=https://sso.example.com
BOCHORD_OIDC_CLIENT_ID=bochord
BOCHORD_OIDC_CLIENT_SECRET=...
# Optional label for the login button ("Continue with <name>"; default "SSO").
BOCHORD_OIDC_PROVIDER_NAME=Okta
```

The server discovers the provider's endpoints from the issuer at startup,
requests the `openid email profile` scopes, and verifies ID tokens against the
issuer's JWKS. The ID token must include non-empty `sub` and `email` claims;
`name` and `picture` fill in the optional profile fields. The ID token must
also prove the email is verified: `email_verified` must be true. Entra ID never
sends `email_verified`. In the Entra app registration, open **Token
configuration**, add the optional ID-token claims `email` and `xms_edov`, and
save. If the portal does not list `xms_edov`, add
`{"name": "xms_edov", "essential": false}` under `optionalClaims.idToken` in
the **Manifest**.

If the server reaches the IdP at a different URL than browsers do (common with
docker-compose, where the browser sees `http://localhost:5556` but containers
must dial `http://dex:5556`), set `BOCHORD_OIDC_INTERNAL_ISSUER_URL` to the
server-side URL. Discovery, token exchange, and JWKS fetches then use the
internal URL while ID tokens are still validated against the public
`BOCHORD_OIDC_ISSUER_URL`.

Each user's identity key in `users.google_sub` comes from the exact issuer
URL and the token `sub`. If you change `BOCHORD_OIDC_ISSUER_URL` (a new
host, port, scheme, or trailing slash, or a backup restored into another
deployment), add the earlier issuer URL to `BOCHORD_OIDC_PREVIOUS_ISSUER_URLS`.
The next sign-in of each user then moves their existing account to the new
key when the verified email and the token `sub` are the same. The server logs
`relinked user to a new oidc identity` with the old and new keys.

Any other sign-in whose verified email belongs to an account with another key
fails with `409 conflict`, and the log names both keys. This includes a new
`sub` at the same issuer, for example when the IdP deletes and recreates a
user or gives a mailbox to a new person. It also includes a move between
Google and a generic OIDC provider. To move such an account on purpose, clear
its key. The next sign-in with the same verified email then adopts the
account:

```sql
UPDATE users SET google_sub = NULL WHERE email = 'person@example.com';
```

Example: a minimal [Dex](https://dexidp.io/) setup for local testing —

```yaml
# dex-config.yaml
issuer: http://localhost:5556
storage: { type: memory }
web: { http: 0.0.0.0:5556 }
staticClients:
  - id: bochord
    secret: dex-client-secret
    name: bochord
    redirectURIs:
      - http://localhost:8080/v1/auth/oidc/callback
enablePasswordDB: true
staticPasswords:
  - email: admin@example.com
    # bcrypt of "password"
    hash: "$2a$10$2b2cU8CPhOTaGrs1HRQuAueS7JTT5ZHsHSzYiFPm1leZck7Mc8T4W"
    username: admin
    userID: 08a8684b-db88-4b73-90a9-3cd1661f5466
```

with the matching bochord settings:

```text
BOCHORD_OIDC_ISSUER_URL=http://localhost:5556
BOCHORD_OIDC_INTERNAL_ISSUER_URL=http://dex:5556   # only when bochord runs in the same compose network
BOCHORD_OIDC_CLIENT_ID=bochord
BOCHORD_OIDC_CLIENT_SECRET=dex-client-secret
BOCHORD_OIDC_PROVIDER_NAME=Dex
```

### The org and its login gate

Login is gated to your organization's domains (`BOCHORD_ORG_DOMAINS`, a
comma-separated list that supports multiple domains for acquisitions). The
server does not start without it. Sharing with "everyone" means _anyone in the
org_, because only org members can authenticate, and every reader must sign
in. Set `BOCHORD_ORG_NAME` to label the org in the UI (e.g. "Anyone in
Acme"). People search finds every user who has signed in.

> With Google, set the OAuth consent screen to **Internal** so Google itself
> restricts sign-in to your Workspace organization, and set
> `BOCHORD_ORG_DOMAINS` to the same email domain(s). The two together ensure
> only org members can authenticate.

```text
BOCHORD_ORG_DOMAINS=acme.com,acme-labs.io
BOCHORD_ORG_NAME=Acme
```

You can also set a server-wide sharing default applied to every
created document (`BOCHORD_DEFAULT_DOC_PERMISSION`: `viewer`, `commenter`,
`editor`, or `private`, the default). Users can set a different preference on the CLI by
setting the same env variable on their system while using the CLI.

## Local dev stack (docker compose)

The repository ships a ready-made compose stack —
[`docker-compose.yml`](../docker-compose.yml) — that runs the server together
with Postgres, versitygw (S3), and a Dex identity provider configured exactly
like the split-horizon example above ([`dev/dex-config.yaml`](../dev/dex-config.yaml)):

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
(above) and bring their own Postgres and S3.

`make e2e` (a wrapper around [`scripts/e2e.sh`](../scripts/e2e.sh)) boots the
stack and runs a non-interactive end-to-end test: OIDC login, service
accounts, CLI push/pull, comments, sharing, folders, sandboxed rendering, and
the KV events stream. `scripts/e2e.sh down` removes the stack and its volumes.

### Use your own Postgres and object storage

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
For production, also replace Dex and the dev secrets, or use [Docker](#docker).

## Docker

Build the image from source, or pull the prebuilt image from GitHub Container Registry.
Building needs the Buildx plugin (see [Local dev stack](#local-dev-stack-docker-compose));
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
[`.env.example`](../.env.example) to `.env`, fill it in, and pass it through:

```bash
docker run --rm -p 8080:8080 --env-file .env \
  ghcr.io/crestai-labs/bochord:latest
```

Open <http://localhost:8080>. See `.env.example` for every variable; the
reference tables below document them too.

For production, sit bochord behind a TLS-terminating reverse proxy (nginx,
Caddy, Cloudflare, ALB, etc.) and set `BOCHORD_APP_ORIGIN` / `BOCHORD_RENDER_ORIGIN` to
the public HTTPS URLs.

## Bare metal / systemd

```bash
git clone https://github.com/crestai-labs/bochord.git
cd bochord
make build              # produces bin/bochord-server and bin/bochord

# Place the binary and create an env file
sudo install -m 0755 bin/bochord-server /usr/local/bin/bochord-server
sudo install -m 0640 -o root -g root /dev/stdin /etc/bochord/env <<'EOF'
# nosemgrep: generic_postgres_string
DATABASE_URL=postgres://bochord:pass@localhost:5432/bochord?sslmode=disable
BLOB_BUCKET=bochord-prod
BLOB_REGION=us-east-1
BLOB_ACCESS_KEY_ID=AKIA...
BLOB_SECRET_ACCESS_KEY=...
BOCHORD_APP_ORIGIN=https://bochord.example.com
BOCHORD_RENDER_ORIGIN=https://render.bochord.example.com
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
SESSION_SECRET=...
EOF

sudo tee /etc/systemd/system/bochord.service > /dev/null <<'EOF'
[Unit]
Description=bochord
After=network.target

[Service]
EnvironmentFile=/etc/bochord/env
ExecStart=/usr/local/bin/bochord-server
Restart=on-failure
DynamicUser=true

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now bochord
```

Terminate TLS at nginx, Caddy, or any reverse proxy of your choice.

## Environment variables

### Required

| Variable                       | Purpose                                                                                                                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                 | Postgres connection string. Auto-runs migrations at startup unless disabled.                                                                                                                                                                 |
| `BLOB_BUCKET`                  | S3-compatible bucket name for stored HTML versions.                                                                                                                                                                                          |
| `BOCHORD_APP_ORIGIN`           | Public URL where the web UI is served. Also injected into the served `index.html` so the frontend can render correct copy-paste commands (CLI, curl, agent prompts).                                                                         |
| `BOCHORD_RENDER_ORIGIN`        | Public URL where uploaded HTML is sandbox-rendered. Use a wildcard (`https://*.render.example.com`) so each document gets its own hostname. Must be outside the hostname of `BOCHORD_APP_ORIGIN` (see `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN`). |
| `BOCHORD_RENDER_ALLOWED_HOSTS` | Optional. Comma-separated hostnames documents may load from and connect to; unset allows any host. See the render origin notes under Requirements.                                                                                           |
| `BOCHORD_RENDER_SCRIPTS`       | Optional. `per-document` (default) renders a document without its scripts unless the operator allowed them with `bochord-server docs allow-scripts`; `allow` runs the scripts of every document.                                             |
| `SESSION_SECRET`               | Session signing key. At least 32 random bytes.                                                                                                                                                                                               |

### Sign-in (exactly one provider)

| Variable                            | Purpose                                                                                                                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_OAUTH_CLIENT_ID`            | Google OAuth web client ID.                                                                                                                                                                    |
| `GOOGLE_OAUTH_CLIENT_SECRET`        | Google OAuth web client secret.                                                                                                                                                                |
| `BOCHORD_OIDC_ISSUER_URL`           | Issuer URL of a generic OIDC provider (Okta, Entra ID, Keycloak, Dex, ...). Endpoints are discovered from `/.well-known/openid-configuration`.                                                 |
| `BOCHORD_OIDC_CLIENT_ID`            | OIDC client ID.                                                                                                                                                                                |
| `BOCHORD_OIDC_CLIENT_SECRET`        | OIDC client secret.                                                                                                                                                                            |
| `BOCHORD_OIDC_PROVIDER_NAME`        | Optional display label for the login button. Defaults to `SSO` (`Google` when the Google pair is used).                                                                                        |
| `BOCHORD_OIDC_INTERNAL_ISSUER_URL`  | Optional server-side base URL for the IdP when it differs from the browser-facing issuer (split horizon, e.g. docker-compose).                                                                 |
| `BOCHORD_OIDC_PREVIOUS_ISSUER_URLS` | Optional comma-separated issuer URLs that the deployment used before. A user with the same `sub` under one of them keeps their account. See [Generic OIDC providers](#generic-oidc-providers). |

Set either the `GOOGLE_OAUTH_*` pair or the `BOCHORD_OIDC_*` variables, never
both. The redirect URI to register is
`<BOCHORD_APP_ORIGIN>/v1/auth/google/callback` for Google and
`<BOCHORD_APP_ORIGIN>/v1/auth/oidc/callback` for everything else.

### Optional

| Variable                                  | Default     | Purpose                                                                                                                                                                                                           |
| ----------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOCHORD_PORT`                            | `8080`      | Public app/API listen port.                                                                                                                                                                                       |
| `BOCHORD_METRICS_PORT`                    | `9090`      | Port for the separate listener that serves `/metrics`. Keep private (scrape over internal networking); never give it a public domain.                                                                             |
| `BOCHORD_MIGRATE`                         | `true`      | Run database migrations on boot. Set `false` to skip.                                                                                                                                                             |
| `BOCHORD_DEFAULT_DOC_PERMISSION`          | `private`   | Server-wide default sharing applied when a document is created: `viewer`, `commenter`, `editor`, or `private` (no grant). Requests may override per document via the `default_permission` form field.             |
| `BOCHORD_LABELS_ENABLED`                  | `false`     | Set `true` to turn on document labels: the labels API, `label:` in search, and labels in the UI.                                                                                                                  |
| `BOCHORD_KV_EVENTS_MODE`                  | `auto`      | `auto`, `notify`, or `poll`; controls how document KV streams discover persisted events.                                                                                                                          |
| `BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL` | unset       | Direct or session-pooled URL to the same database for the dedicated LISTEN connection. Never use a transaction-pooling endpoint.                                                                                  |
| `BOCHORD_APPROVAL_WEBHOOK_URL`            | unset       | Webhook that receives [approval events](#approval-events). Unset turns them off.                                                                                                                                  |
| `BOCHORD_APPROVAL_WEBHOOK_SECRET`         | unset       | At least 32 random bytes that sign each approval event. Required with the URL.                                                                                                                                    |
| `BOCHORD_PREVIOUS_ORIGINS`                | unset       | Comma-separated app origins that this deployment used before. Requests to them get a permanent redirect to the same path on `BOCHORD_APP_ORIGIN`, and the CLI saves the new URL. Route these hosts to the server. |
| `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN`      | `false`     | Set `true` to allow app and render origins on the same hostname. Unsafe: documents can script against the app. Never in prod.                                                                                     |
| `BOCHORD_COMMIT_SHA` / `COMMIT_SHA`       | unset       | Build revision exposed at `/commit.txt`.                                                                                                                                                                          |
| `BOCHORD_ORG_DOMAINS`                     | unset       | Comma-separated org domains. Required: the login gate.                                                                                                                                                            |
| `BOCHORD_ORG_NAME`                        | unset       | Org display name used in share UI copy (e.g. "Anyone in Acme").                                                                                                                                                   |
| `BOCHORD_ADMIN_EMAILS`                    | unset       | Comma-separated email addresses of the [administrators](#administrators) of the deployment. Unset means none.                                                                                                     |
| `BLOB_REGION`                             | `us-east-1` | AWS region for the S3 client.                                                                                                                                                                                     |
| `BLOB_ENDPOINT`                           | unset       | Custom S3 endpoint (MinIO, R2, etc.).                                                                                                                                                                             |
| `BLOB_ACCESS_KEY_ID`                      | unset       | Override AWS-SDK default credential chain.                                                                                                                                                                        |
| `BLOB_SECRET_ACCESS_KEY`                  | unset       | Override AWS-SDK default credential chain.                                                                                                                                                                        |
| `BLOB_FORCE_PATH_STYLE`                   | `false`     | Set to `true` for MinIO and most non-AWS S3 implementations.                                                                                                                                                      |

`BOCHORD_KV_EVENTS_MODE=auto` attempts `LISTEN/NOTIFY` only when
`BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL` is explicitly set. Without that URL it
uses coalesced polling. The listener URL must reach the same database directly
or through session pooling; the normal `DATABASE_URL` may still use a separate
route for queries and notification sends.

The same per-document stream also carries document, comment, and presence
events. Open viewers refresh comments, hear about new versions, and see who
else is viewing, whichever replica served each request. Presence rows expire
after ten minutes, so the event table does not grow with viewing time.

Live cursors use the same stream but are never stored. Each cursor also
carries the center of its viewer's view, so another viewer can follow them, and
a cursor chat message of at most 100 characters, which the viewer types after /.
In `notify` mode, each
batch of pointer positions goes to every replica as a notification. In `poll`
mode, a viewer sees only the cursors of viewers that the same replica serves.
Thus, use `notify` when you run more than one replica.

The document page holds one WebSocket for each open document, at
`GET /v1/documents/{id}/live`. It carries the events of the stream to the
page, and the presence and the cursor of the viewer to the server. The server
lists a viewer while their connection is open. The SSE stream at
`GET /v1/documents/{id}/kv/events` and the presence and cursor POST routes stay
for older pages and other clients. A proxy in front of bochord must pass
WebSocket upgrades. Traefik and ingress-nginx do this by default. The server
pings each connection every 25 seconds, so an idle timeout of 60 seconds or
more keeps the connection open.

`notify` fails startup if LISTEN cannot be verified. It prefers the listener URL
and otherwise uses `DATABASE_URL`, which is an explicit assertion by the
operator that the connection preserves session state. `poll` never opens a
listener. If PgBouncer transaction pooling is the only available database
route, use `poll`.

If `BLOB_ACCESS_KEY_ID` and `BLOB_SECRET_ACCESS_KEY` are omitted, the
AWS SDK default credential chain is used (IRSA, instance profile,
shared config, etc.).

## Approval events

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

## Health and metadata endpoints

```text
GET /openapi.json              OpenAPI 2.0 (Swagger 2.0) spec
GET /api-docs                  Swagger UI
GET /commit.txt                Build revision (controlled by BOCHORD_COMMIT_SHA) (Can be used for canary deployments)
GET /livez                     Liveness JSON: {"status":"ok"}
GET /readyz                    Readiness JSON with dependency checks
GET /.well-known/bochord.json   Deployment discovery
```

## How the frontend gets its public URL

When the server returns `index.html`, it substitutes the `BOCHORD_APP_ORIGIN`
value into a placeholder so the React app can read it synchronously at
boot. This drives copy-paste-correct commands in the UI:

- The install and sign-in commands and the `curl` example on the
  **Developers** page.
- The bearer-token CLI snippet in the **Service accounts** detail
  panel.

No extra API call is made; the value comes from the same env you already
configured for the server.

## Document titles and link previews

For a document page (`/app/d/:id`), the server also puts the document's title,
a short description and Open Graph tags into `index.html`, so that browser
tabs, bookmarks and link previews show the document before the app loads. The
description is the start of the document's text, or the owner and the date of
the last version when the text is not indexed yet. Sensitive values such as
one-time codes are redacted from the description.

Only a caller who may read the document gets them. Everyone else, including a
chat app that fetches the link to preview it, gets the generic page: the app
that fetches the link is not signed in. `og:url` needs
`BOCHORD_APP_ORIGIN`.

Document pages are sent with `Cache-Control: private, no-cache`, because their
content depends on who asks. If the lookups take longer than a second, the
server sends the generic page.

## Storage notes

`bochord` stores uploaded HTML versions in blob storage and metadata,
comments, grants, sessions, and OAuth state in Postgres. Each create, push,
upload, API edit or restore makes a new version. Typing in the browser makes
no version: each edit is an operation, and Postgres keeps the operations in a
log (`document_ops`). While people type, the newest version is open. Its blob
is a snapshot, and the operations after it complete it. A server seals the
open version 10 minutes after the last operation, or before the next push,
upload, API edit, restore or approval. A sealed version is immutable. Thus one
sitting of typing, by one person or by several, is one version. The log drops
the text of an operation 10 minutes after the seal, and the operation when it
is 7 days old. The UI shows the versions as the document's history. To find the source of
an edit by position, the render adds a `data-bochord-source` attribute to
each element of the document. The stored HTML never contains it.

For search, Postgres also keeps the visible text of each new version. After an
upgrade from a release without content search, every server reads the older
current versions from blob storage in the background and indexes them. Until a
document is indexed, search matches its title only.

For v1, each document should be one self-contained HTML file. If a
document needs images, embed them as data URLs:

```html
<img src="data:image/png;base64,..." alt="diagram" />
```

## Administrators

`BOCHORD_ADMIN_EMAILS` names the administrators of the deployment, by the email
address they sign in with (any case):

```bash
BOCHORD_ADMIN_EMAILS=alice@acme.com,bob@acme.com
```

An administrator gets Administration in the account menu (`/app/admin`) and the
`/v1/admin` API; anyone else gets neither (404). Remove an address and restart the server: that person is no
longer an administrator. Nothing else makes one, and a bot never is one, even
a bot that an administrator owns.

An administrator sees who can reach what, never what is in it:

- Users: email, name, first and last sign-in, status, and how many projects
  and bots each owns. Stop or start a user. A stopped user is locked out as by
  `bochord-server users disable`, and the keys of their bots stop working. An
  administrator cannot stop themselves.
- Bots: address, owner, creation, status, and the last use of a key. Stop or
  start a bot. The owner cannot start a bot that an administrator stopped.
- Projects: name, owner, members and their roles, documents, last change. Of
  My project of each person, only its owner and the number of documents. Give
  the project of a stopped person (one who left) to another person who signed
  in; the project of an active owner does not move.
- Scripts: the documents whose scripts may run (`BOCHORD_RENDER_SCRIPTS=per-document`),
  by ID, project, owner and when they were allowed; the title only of a
  document the administrator may read. Revoke any of them. Allow the scripts of
  a document the administrator may read, as `bochord-server docs allow-scripts`
  does.

Being an administrator opens no document, folder, comment, version or search
result: the other routes treat an administrator as anyone else. The
administration shows no document titles, no names of folders below a project,
no bodies and no comments.

Each action of an administrator is recorded: who, when, what, and on whom. The
newest 200 show at the bottom of the Administration page
(`GET /v1/admin/actions`).

## Disabling users and revoking sessions

Lock out a person who left, or end the sessions of a leaked credential, with
the `users` commands of the server binary. They connect to `DATABASE_URL`
directly, so run them where the server's environment is set (for example,
`kubectl exec deploy/bochord -- bochord-server users list`), against a
database that a server of the same release has migrated.

```bash
bochord-server users list                     # email, id, status
bochord-server users disable alice@acme.com
bochord-server users enable alice@acme.com
bochord-server users revoke-sessions alice@acme.com
```

`revoke-sessions` ends, at once:

- the browser sessions issued before the command,
- every CLI token of the user,
- the CLI sign-ins not yet completed.

The user can sign in again and gets new credentials.

`disable` does the same, and the user can no longer sign in or use any
credential. The keys of the service accounts that the user owns stop working
too. The user's name
still shows on their documents and comments. `enable` lets the user sign in
again; the revoked credentials stay revoked, and the service account keys work
again.

Render and print links, which last a few minutes, are not revoked.
Accepting a service account transfer revokes the keys of the service account,
so the previous owner cannot keep using them. The new owner creates new keys.

## Upgrading

Postgres migrations are applied automatically at startup unless
`BOCHORD_MIGRATE=false`. The Docker image honors this. To
roll back, deploy the previous image tag and pre-apply any matching
down-migration manually if needed; the binary does not auto-rollback.

### Rolling deploy to the release with live editing

Migration 44 makes an edit an operation in a log, and a version a checkpoint.
After it, a server of the release before cannot save a version:
`versions.seq` has no default, so its insert fails and no version is saved.
That server would otherwise save a stale snapshot and remove text that people
typed. Thus the order of the deploy matters:

1. If you set `BOCHORD_MIGRATE=false`, apply the migrations first.
2. Deploy the new server image. The first new server applies the migration
   when it starts. The image also carries the CLI of the same release (see
   [The CLI ships with the server](releasing.md#the-cli-ships-with-the-server)).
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

## Production checklist

- [ ] `BOCHORD_APP_ORIGIN` and `BOCHORD_RENDER_ORIGIN` on different hostnames, the render origin a wildcard (`https://*.render.example.com`)
      (enforced at startup), and `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN` unset.
- [ ] HTTPS everywhere (TLS at the proxy/ingress).
- [ ] `SESSION_SECRET` rotated to a fresh 32+ byte value, stored in a
      secret manager.
- [ ] OAuth/OIDC redirect URIs registered at the IdP match `BOCHORD_APP_ORIGIN`.
- [ ] Postgres backups configured.
- [ ] Blob storage versioning / lifecycle rules configured.
- [ ] `BOCHORD_COMMIT_SHA` baked into your image so `/commit.txt`
      reports the running build.
- [ ] Monitoring scraping `/metrics` on the metrics port (`BOCHORD_METRICS_PORT`,
      default `9090`). Keep this port private — do not expose it publicly.

## CLI installation for users

Once you've shipped a release, users (and their agents) install the CLI
with:

```bash
curl -fsSL https://bochord.example.com/install.sh | sh
bochord auth login https://bochord.example.com
```

The installer replaces an existing install in place. Otherwise it uses the
first writable directory that is already on `PATH` from `~/.local/bin`,
`~/bin`, and `/usr/local/bin`, so `bochord` works in the same terminal. If
none of them is on `PATH`, it installs to `~/.local/bin` and adds that
directory to the shell profile for new terminals. For a system install, run
`curl -fsSL https://bochord.example.com/install.sh | sh -s -- --system`.
Set `BOCHORD_INSTALL_DIR` to choose the directory.

For self-hosted instances, pass the URL to `bochord auth login` so the
CLI knows which server to authenticate against.
