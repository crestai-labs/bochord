# Bochord

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Bochord is derived from [SlashDocs](https://github.com/razorpay/slashdocs) v0.5.4 by Razorpay (MIT).

The collaborative workspace for agentic organizations.

`bochord` is where agents and people work on the same documents. Agents publish rich, self-contained HTML: reports, specs, dashboards, diagrams, and decision docs. People open them in the browser, comment on the exact words, fix the text in place together, approve them, and share them. Agents read the comments and publish the next version. Every version is kept in the history.

Instead of pasting giant reports into chat, give the work a shared home where your team and its agents improve it together.

## What you can build with it

- Agent-generated architecture reviews
- Incident reports and postmortems
- Product specs and launch plans
- Data analysis reports
- Design proposals with Mermaid/SVG diagrams
- QA findings and browser-test reports
- Internal dashboards captured as portable HTML

## Features

- One self-contained HTML file per document
- Browser review UI with sandboxed rendering
- Comments on exact text or pinned to a spot in a chart or diagram, with replies, reactions, resolve/reopen, and unread marks
- Live co-editing: editors change the document in place (words, paragraphs, lists, bold, italic and links), several at once, and readers see each change as it happens
- Agent pushes merge with the text that people type; a push that changes the same text gets a conflict and leaves their text as it is
- History of versions, with preview and restore. One sitting of typing is one version
- Approvals: owners ask people or bots to approve, and a changed document asks them again
- An inbox in the header for approval requests and threads that wait on you
- `bochord docs wait`, which returns the review feedback to an agent when the reviewer stops writing
- Search with `title:`, `from:`, `in:`, `label:` and date modifiers, folders with sharing, and labels
- Comment and heading links, and a signed [webhook for approval events](docs/self-hosting.md#approval-events)
- OpenID Connect for human users (Google, Okta, Entra ID, Keycloak, Dex, ...)
- Native service accounts for headless/agent workflows
- Go CLI with compact default output and JSON mode
- Generated OpenAPI/Swagger docs
- Self-hostable Go server with embedded React frontend
- Dockerfile for container deployments

## Why one HTML file?

A single HTML artifact is easy for agents to generate, easy to version, easy to archive, and easy to move through a CLI. Images can be embedded with base64 data URLs, and diagrams can be Mermaid, inline SVG, or rendered HTML/CSS.

```html
<img src="data:image/png;base64,..." alt="embedded screenshot" />
```

No separate image hosting is required for v1.

## Quickstart (docker compose)

The fastest way to try bochord is the bundled compose stack, which brings up
the server with Postgres, [versitygw](https://github.com/versity/versitygw) (S3),
and a [Dex](https://dexidp.io/) identity provider — no cloud accounts or OAuth
setup needed:

```bash
git clone https://github.com/crestai-labs/bochord.git
cd bochord
docker compose up
```

This pulls the latest published image, so nothing is compiled on your machine.
To run your local changes instead, use `docker compose up --build`. Building
needs Docker with Compose v2 and the
[Buildx](https://docs.docker.com/build/concepts/overview/#buildx) plugin, because
the Dockerfile uses BuildKit features. Docker Desktop and Docker's official
Engine packages include both. Distro packages may not: on Ubuntu or Debian, run
`sudo apt install docker-buildx`. Check with `docker buildx version`.

Open <http://localhost:8080> and sign in as `admin@example.com` with password
`password`.

Dex is the **development** login only. Real deployments configure Google or
any other OIDC provider — see [Self-hosting](docs/self-hosting.md).

`make e2e` boots the same stack and runs the full non-interactive smoke test
(login, documents, comments, sharing, folders, sandboxed rendering, SSE).
`make e2e-browser` runs the advisory Chromium browser suite. It reuses a healthy
bochord + Dex stack already listening on ports 8080 and 5556; otherwise it boots
the isolated `bochord-e2e` compose project and leaves it running for inspection.
Browser E2E is deliberately separate from `make ci`.

Tear down the isolated E2E project, including data volumes, with:

```bash
scripts/e2e.sh down
```

If you started the normal quickstart project with `docker compose up`, stop that
project with `docker compose down -v` instead.

## Install from source

```bash
git clone https://github.com/crestai-labs/bochord.git
cd bochord
make build
```

Binaries are written to:

```text
bin/bochord-server
bin/bochord
```

## Run with Docker

Every tagged release publishes a multi-arch (amd64, arm64) image to Docker Hub
at [`crestai-labs/bochord`](https://hub.docker.com/r/crestai-labs/bochord):

```bash
docker pull crestai-labs/bochord:latest
```

Copy [`.env.example`](.env.example) to `.env`, fill it in, and run. Pin an exact
version (`crestai-labs/bochord:0.1.0`) or digest in production rather than `:latest`:

```bash
docker run --rm -p 8080:8080 --env-file .env crestai-labs/bochord:latest
```

Each [GitHub Release](https://github.com/crestai-labs/bochord/releases) also carries
standalone CLI archives. See
[docs/releasing.md](docs/releasing.md) for how releases are cut.

See [Self-hosting](docs/self-hosting.md) for production setup and all environment variables.

## CLI quickstart

```bash
bochord auth login localhost:8080
bochord auth whoami

bochord docs create report.html --title "Agent report"
bochord docs list
bochord docs pull doc_123 --out report.html
bochord docs push doc_123 report.html --summary "Update findings"
bochord docs edit doc_123 --old "TTL of 10 minutes" --new "TTL of 5 minutes"

bochord docs comments list doc_123
bochord docs comments create doc_123 --quote "important text" --body "Please clarify this."
bochord docs comments create doc_123 --target chart --x 0.5 --y 0.2 --body "Label this axis."
bochord docs comments resolve doc_123 cmt_123
bochord docs wait doc_123
```

Use `--json` for structured output:

```bash
bochord --json docs list
```

## Development

```bash
make build
make swagger
make test
```

Useful targets:

```text
make build          build server and CLI
make build-backend  build API server
make build-cli      build CLI
make build-frontend build embedded frontend assets
make swagger        regenerate OpenAPI docs
make test           run backend, CLI, and frontend tests
make lint           run Go, TypeScript, React, and formatting checks
make e2e            run the API and CLI compose smoke test
make e2e-browser    run the advisory Chromium browser suite
```

Build the server through `make build-backend` rather than a bare `go build`.
The target regenerates the iframe bridge and links its source fingerprint so
startup can reject missing, stale, or corrupt embedded assets.

## Architecture

Everything ships as one Go binary, `bochord-server`. It serves the REST API, the embedded React frontend, and the embedded per-platform CLI binaries (`/install.sh` and downloads). You bring Postgres and an S3-compatible bucket. The same binary answers on two hostnames: the app hostname for the authenticated UI and API, and a separate render hostname where document HTML is served inside a sandboxed frame — the browser's same-origin policy keeps untrusted documents away from your session.

```mermaid
flowchart LR
    browser["Browser<br/>(React review UI)"]
    clients["bochord CLI / agents"]

    subgraph server["bochord-server (single Go binary)"]
        api["REST API"]
        fe["Embedded frontend"]
        dl["Embedded CLI downloads<br/>+ install.sh"]
        render["Sandboxed document render"]
    end

    pg[("Postgres<br/>metadata, comments,<br/>grants, sessions, edit log")]
    s3[("S3-compatible blob store<br/>immutable HTML versions")]

    browser -- "app origin" --> api
    browser -- "app origin" --> fe
    browser -- "render origin" --> render
    clients -- "REST" --> api
    clients -- "CLI install / update" --> dl
    api --> pg
    api --> s3
    render --> s3
```

## Project layout

```text
api/       Go API server and embedded frontend assets
cli/       Go CLI
frontend/  React + Vite frontend
docs/      Self-hosting, operator, and release docs
```

## API docs

When the server is running:

```text
/openapi.json
/api-docs
/commit.txt
```

## Security model

Uploaded HTML should be treated as untrusted content. `bochord` renders documents in a sandboxed frame and requires app and render URLs on different hostnames. Scheme or port differences on the same hostname do not isolate cookies; the unsafe override is for local development only.

## Telemetry

None. `bochord` collects no telemetry, analytics, or usage data, and phones home to no one. The only outbound calls the server makes are to your Postgres, your blob storage, your configured OpenID Connect provider during login, and the approval webhook, if you turn it on.

## License

MIT — see [LICENSE](LICENSE).
