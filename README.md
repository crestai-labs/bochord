<p align="center">
  <img src="docs/assets/logo.png" alt="Bochord" width="160" />
</p>

<h1 align="center">Bochord</h1>

<p align="center"><strong>A safe home for the HTML documents that agents and people write</strong></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT" /></a>
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> · <a href="#quickstart">Quickstart</a> · <a href="#usage">Usage</a> · <a href="docs/self-hosting.md">Self-hosting</a> · <a href="https://crestai-labs.github.io/bochord/">Documentation</a>
</p>

---

Bochord is a server for sharing HTML documents inside an organization. Agents and people publish reports, specs, and diagrams as HTML. Readers open them in the browser, comment on the exact words, and approve them. Agents read the comments from the CLI and publish the next version.

Bochord is derived from [SlashDocs](https://github.com/razorpay/slashdocs) v0.5.4 by Razorpay (MIT).

> [!NOTE]
> Each [release](https://github.com/crestai-labs/bochord/releases) has archives of the CLI and a server image, `ghcr.io/crestai-labs/bochord`. To run unreleased changes, build from this repository.

## Why Bochord?

Agents write HTML well: a report with tables, charts, and diagrams is easier to read as a page than as Markdown in a chat. Sharing that page is the hard part:

- A file on one machine reaches nobody else.
- A static file server gives every page the same origin, so one page with a script can read all the others.
- Feedback written in chat loses the place it points to, and the agent cannot find it later.
- After the third revision, nobody knows which copy is current.

Bochord takes over this part. Each document is one self-contained HTML file with a stable URL, a version history, and comments that stay attached to the text they are about. The server treats every document as untrusted: it renders the document in a sandboxed frame on a separate origin, and the document's own scripts do not run unless the operator allows them.

## What Bochord is not

- **Not an editor or a wiki.** Documents are written elsewhere, by an agent or by hand, and published as finished HTML.
- **Not a static site host.** A document is one HTML file. There are no multi-file sites and no Git-backed sources. `bochord inline` packs a page with local assets into that one file.
- **Not a public publishing service.** Every reader signs in. It is built for use inside one organization.

## How it works

```mermaid
flowchart LR
    browser["Browser<br/>(React UI)"]
    clients["bochord CLI / agents"]

    subgraph server["bochord-server (single Go binary)"]
        api["REST API"]
        fe["Embedded frontend"]
        dl["Embedded CLI downloads<br/>+ install.sh"]
        render["Sandboxed document render"]
    end

    pg[("Postgres<br/>metadata, comments,<br/>grants, sessions")]
    s3[("S3-compatible blob store<br/>immutable HTML versions")]

    browser -- "app origin" --> api
    browser -- "app origin" --> fe
    browser -- "render origin" --> render
    clients -- "REST" --> api
    clients -- "CLI install" --> dl
    api --> pg
    api --> s3
    render --> s3
```

The server is one Go binary with the frontend and the CLI downloads embedded. It keeps metadata in Postgres and every HTML version in S3-compatible storage. The app and the documents are served on different hostnames, so the browser's same-origin policy keeps a document away from the reader's session.

| Concept         | Meaning                                                                                                                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document        | One self-contained HTML file. Every push that changes it is a new version, and the history keeps them all, with preview and restore                                                                                                      |
| Render          | A document is shown in a sandboxed iframe on the render origin. Its scripts do not run by default. The operator allows them for one document with `bochord-server docs allow-scripts <doc_id>`, or for all with `BOCHORD_RENDER_SCRIPTS` |
| Folder          | Folders hold documents and other folders, and the UI shows them as a tree. Access is granted on a project (a folder at the top) or a document, to a person, a service account, or everyone, as viewer, commenter, or editor              |
| Comment         | A thread anchored to quoted text or pinned to a spot in a chart or diagram, with replies, reactions, and resolve/reopen. Agents read and answer them from the CLI                                                                        |
| Approval        | Owners ask people or service accounts to approve a document. Approval events can be sent to a signed [webhook](docs/operations/approval-events.md)                                                                                       |
| Service account | An identity with keys for agents and CI. People sign in with OpenID Connect (Google, Okta, Entra ID, Keycloak, Dex, ...)                                                                                                                 |

## Requirements

| Kind              | Product                                         |
| ----------------- | ----------------------------------------------- |
| Database          | Postgres 14 or later                            |
| Blob store        | S3-compatible object storage                    |
| Sign-in           | An OpenID Connect provider                      |
| Network           | Two hostnames: one for the app, one for renders |
| Build (compose)   | Docker with Compose v2 and Buildx               |
| Build (from code) | Go and Node.js                                  |

Details and all environment variables are in [Self-hosting](docs/self-hosting.md).

## Quickstart

The bundled compose stack builds the server from this checkout and runs it with Postgres, [versitygw](https://github.com/versity/versitygw) (S3), and a [Dex](https://dexidp.io/) identity provider:

```sh
git clone https://github.com/crestai-labs/bochord.git
cd bochord
docker compose up --build
```

Open <http://localhost:8080> and sign in as `admin@example.com` with password `password`. The app is served on `localhost:8080` and documents render on `127.0.0.1:8080`, which the browser treats as a different origin.

Dex is the development login only, with a static user and fixed secrets. A real deployment configures its own OIDC provider, Postgres, and S3: see [Self-hosting](docs/self-hosting.md).

Then install the CLI from the running server and sign in:

```sh
curl -fsSL http://localhost:8080/install.sh | sh
bochord auth login http://localhost:8080
```

The CLI of the latest release is also on Homebrew: `brew install crestai-labs/tap/bochord`.

To build without Docker, run `make build`. It writes `bin/bochord-server` and `bin/bochord`.

## Usage

```sh
# Publish a document, then push a new version
bochord docs create report.html --title "Agent report" --personal
bochord docs pull doc_123 --out report.html
bochord docs push doc_123 report.html --summary "Update findings"

# Pack a page with local stylesheets, images and scripts into one file
bochord inline site/index.html -o report.html

# Read and answer the review
bochord docs comments list doc_123
bochord docs comments create doc_123 --quote "important text" --body "Please clarify this."
bochord docs comments resolve doc_123 cmt_123
bochord docs wait doc_123

# Browse and search
bochord folders list --path /Reports
bochord docs list "incident"
```

Add `--json` for structured output. Agents should run `bochord guidelines` before they write a document: it prints the authoring rules. All commands are in the [CLI reference](cli/README.md), and [`skills/bochord`](skills/bochord/SKILL.md) is a skill that teaches an agent to use them.

A document that needs its own scripts, such as an interactive chart, renders without them until the operator allows it on the server:

```sh
bochord-server docs allow-scripts doc_123
```

## FAQ

**Can a document span several files?**
No. One document is one HTML file. `bochord inline` embeds local stylesheets, images, and scripts into it, and images can also be `data:` URLs.

**Why do the scripts in my document not run?**
That is the default: the render frame runs only Bochord's own scripts. An operator allows the scripts of one document with `bochord-server docs allow-scripts`.

**Is there a Docker image?**
Yes. Each release publishes `ghcr.io/crestai-labs/bochord` for linux/amd64 and linux/arm64: see [Self-hosting](docs/operations/docker.md).

**Is there an API?**
Yes. A running server serves its OpenAPI document at `/openapi.json` and a browser for it at `/api-docs`. The [API reference](docs/api/endpoints.md) lists every endpoint.

## Documentation

The documentation site is <https://crestai-labs.github.io/bochord/>. Its sources are in this repository:

| Document                             | Contents                                                              |
| ------------------------------------ | --------------------------------------------------------------------- |
| [Self-hosting](docs/self-hosting.md) | Requirements, sign-in, environment variables, and the operator's work |
| [CLI reference](cli/README.md)       | Auth, the agent loop, output, and exit codes                          |
| [CLI commands](docs/cli/commands.md) | Every command and its flags                                           |
| [Roadmap](docs/roadmap.md)           | What changes from SlashDocs, and in what order                        |
| [Releasing](docs/releasing.md)       | How a release is cut                                                  |
| [`website/`](website/README.md)      | The documentation site, built from these documents                    |
| [`docs/proposals/`](docs/proposals/) | Design notes for approvals and document page metadata                 |
| [CONTRIBUTING.md](CONTRIBUTING.md)   | Building from source, tests, and how to send changes                  |

## License

Bochord is licensed under the [MIT License](LICENSE), as is SlashDocs, from which it is derived.
