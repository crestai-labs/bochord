# Self-hosting bochord

`bochord` ships as a single Go binary that embeds the web UI. You provide
Postgres, S3-compatible blob storage, and an OpenID Connect identity
provider (Google, Okta, Entra ID, Keycloak, Dex, ...).

## Set up

- [Requirements](operations/requirements.md): what the server needs, and the
  separate app and render origins
- [Configure sign-in](operations/sign-in.md): Google, the org and its login
  gate, and <a id="generic-oidc-providers"></a>[generic OIDC providers](operations/sign-in.md#generic-oidc-providers)
- [Environment variables](operations/environment-variables.md): every variable
  the binary understands

## Deploy

- [Local dev stack (docker compose)](operations/docker-compose.md)
- [Docker](operations/docker.md)
- [Bare metal / systemd](operations/systemd.md)
- [Production checklist](operations/production-checklist.md)
- [CLI installation for users](operations/cli-installation.md)

## Operate

- [Administrators](operations/administrators.md)
- [Disabling users and revoking sessions](operations/users.md)
- [Upgrading](operations/upgrading.md)
- [Approval events](operations/approval-events.md): the signed webhook
- [Health and metadata endpoints](operations/endpoints.md)

## How it works

- [How the frontend gets its public URL](operations/frontend-url.md)
- [Document titles and link previews](operations/link-previews.md)
- [Storage notes](operations/storage.md)
