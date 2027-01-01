# Environment variables

## Required

| Variable                       | Purpose                                                                                                                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                 | Postgres connection string. Auto-runs migrations at startup unless disabled.                                                                                                                                                                 |
| `BLOB_BUCKET`                  | S3-compatible bucket name for stored HTML versions.                                                                                                                                                                                          |
| `BOCHORD_APP_ORIGIN`           | Public URL where the web UI is served. Also injected into the served `index.html` so the frontend can render correct copy-paste commands (CLI, curl, agent prompts).                                                                         |
| `BOCHORD_RENDER_ORIGIN`        | Public URL where uploaded HTML is sandbox-rendered. Use a wildcard (`https://*.render.example.com`) so each document gets its own hostname. Must be outside the hostname of `BOCHORD_APP_ORIGIN` (see `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN`). |
| `BOCHORD_RENDER_ALLOWED_HOSTS` | Optional. Comma-separated hostnames documents may load from and connect to; unset allows any host. See the render origin notes under [Requirements](requirements.md).                                                                        |
| `BOCHORD_RENDER_SCRIPTS`       | Optional. `per-document` (default) renders a document without its scripts unless the operator allowed them with `bochord-server docs allow-scripts`; `allow` runs the scripts of every document.                                             |
| `SESSION_SECRET`               | Session signing key. At least 32 random bytes.                                                                                                                                                                                               |

## Sign-in (exactly one provider)

| Variable                            | Purpose                                                                                                                                                                                                  |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_OAUTH_CLIENT_ID`            | Google OAuth web client ID.                                                                                                                                                                              |
| `GOOGLE_OAUTH_CLIENT_SECRET`        | Google OAuth web client secret.                                                                                                                                                                          |
| `BOCHORD_OIDC_ISSUER_URL`           | Issuer URL of a generic OIDC provider (Okta, Entra ID, Keycloak, Dex, ...). Endpoints are discovered from `/.well-known/openid-configuration`.                                                           |
| `BOCHORD_OIDC_CLIENT_ID`            | OIDC client ID.                                                                                                                                                                                          |
| `BOCHORD_OIDC_CLIENT_SECRET`        | OIDC client secret.                                                                                                                                                                                      |
| `BOCHORD_OIDC_PROVIDER_NAME`        | Optional display label for the login button. Defaults to `SSO` (`Google` when the Google pair is used).                                                                                                  |
| `BOCHORD_OIDC_INTERNAL_ISSUER_URL`  | Optional server-side base URL for the IdP when it differs from the browser-facing issuer (split horizon, e.g. docker-compose).                                                                           |
| `BOCHORD_OIDC_PREVIOUS_ISSUER_URLS` | Optional comma-separated issuer URLs that the deployment used before. A user with the same `sub` under one of them keeps their account. See [Generic OIDC providers](sign-in.md#generic-oidc-providers). |

Set either the `GOOGLE_OAUTH_*` pair or the `BOCHORD_OIDC_*` variables, never
both. The redirect URI to register is
`<BOCHORD_APP_ORIGIN>/v1/auth/google/callback` for Google and
`<BOCHORD_APP_ORIGIN>/v1/auth/oidc/callback` for everything else.

## Optional

| Variable                                  | Default     | Purpose                                                                                                                                                                                                           |
| ----------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOCHORD_PORT`                            | `8080`      | Public app/API listen port.                                                                                                                                                                                       |
| `BOCHORD_METRICS_PORT`                    | `9090`      | Port for the separate listener that serves `/metrics`. Keep private (scrape over internal networking); never give it a public domain.                                                                             |
| `BOCHORD_MIGRATE`                         | `true`      | Run database migrations on boot. Set `false` to skip.                                                                                                                                                             |
| `BOCHORD_DEFAULT_DOC_PERMISSION`          | `private`   | Server-wide default sharing applied when a document is created: `viewer`, `commenter`, `editor`, or `private` (no grant). Requests may override per document via the `default_permission` form field.             |
| `BOCHORD_LABELS_ENABLED`                  | `false`     | Set `true` to turn on document labels: the labels API, `label:` in search, and labels in the UI.                                                                                                                  |
| `BOCHORD_KV_EVENTS_MODE`                  | `auto`      | `auto`, `notify`, or `poll`; controls how document KV streams discover persisted events.                                                                                                                          |
| `BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL` | unset       | Direct or session-pooled URL to the same database for the dedicated LISTEN connection. Never use a transaction-pooling endpoint.                                                                                  |
| `BOCHORD_APPROVAL_WEBHOOK_URL`            | unset       | Webhook that receives [approval events](approval-events.md). Unset turns them off.                                                                                                                                |
| `BOCHORD_APPROVAL_WEBHOOK_SECRET`         | unset       | At least 32 random bytes that sign each approval event. Required with the URL.                                                                                                                                    |
| `BOCHORD_PREVIOUS_ORIGINS`                | unset       | Comma-separated app origins that this deployment used before. Requests to them get a permanent redirect to the same path on `BOCHORD_APP_ORIGIN`, and the CLI saves the new URL. Route these hosts to the server. |
| `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN`      | `false`     | Set `true` to allow app and render origins on the same hostname. Unsafe: documents can script against the app. Never in prod.                                                                                     |
| `BOCHORD_COMMIT_SHA` / `COMMIT_SHA`       | unset       | Build revision exposed at `/commit.txt`.                                                                                                                                                                          |
| `BOCHORD_ORG_DOMAINS`                     | unset       | Comma-separated org domains. Required: the login gate.                                                                                                                                                            |
| `BOCHORD_ORG_NAME`                        | unset       | Org display name used in share UI copy (e.g. "Anyone in Acme").                                                                                                                                                   |
| `BOCHORD_ADMIN_EMAILS`                    | unset       | Comma-separated email addresses of the [administrators](administrators.md) of the deployment. Unset means none.                                                                                                   |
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
