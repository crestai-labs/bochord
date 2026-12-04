# slashdocs CLI

`slashdocs` is the scriptable CLI for the slashdocs HTML review service.

## Install from source

```bash
go build -o bin/slashdocs ./cli
```

## Auth

```bash
slashdocs auth login slashdocs.example.com       # log in to your slashdocs server
slashdocs auth login                          # reuses the active context's server
slashdocs auth whoami
slashdocs auth logout                         # revokes server credential by default
SLASHDOCS_NO_KEYCHAIN=1 slashdocs auth login ... # force file-only token storage
```

There is no built-in default server. Installing via `curl https://<your-server>/install.sh | sh` preconfigures the CLI to use that server; otherwise pass the server URL to `slashdocs auth login`, use `--server`, or set `SLASHDOCS_SERVER`.

Self-hosted login only needs the server URL. The server owns the OIDC configuration (generic `SLASHDOCS_OIDC_*` variables or the Google aliases); the CLI uses server-mediated loopback PKCE.

On a remote shell, such as over SSH, run `slashdocs auth login <server> --no-browser` and open the printed URL in a browser on your computer. After you sign in, the browser fails to open `http://127.0.0.1:<port>/callback?...`. Paste that full URL into the waiting CLI and press Enter. The CLI accepts only the URL with the state of this login, and it exchanges the code with a PKCE verifier that never leaves the CLI.

By default, login stores the secret token in the OS keychain when available and keeps only metadata plus a `token_ref` in `~/.config/slashdocs/config.json`. If the keychain is unavailable, it falls back to storing the token in the config file with `0600` permissions. Set `SLASHDOCS_NO_KEYCHAIN=1` to force file-only storage.

For CI/bots:

```bash
export SLASHDOCS_SERVER=https://slashdocs.example.com
export SLASHDOCS_TOKEN=slashdocs_sa_...
```

## Core agent loop

```bash
slashdocs docs list
slashdocs docs list 'incident author:alice@example.com labels:api,review in:"Product Specs"'
slashdocs docs list 'author:/@example\.com$/ labels:/^api-/'
slashdocs docs labels set doc_123 api review-ready
slashdocs docs labels list doc_123
slashdocs docs pull doc_123 --out report.html
slashdocs docs comments list doc_123 --json > review.json
# edit report.html
slashdocs docs push doc_123 report.html --summary "Address review comments"
# or change only the text that needs it, without uploading the file
slashdocs docs edit doc_123 --old "TTL of 10 minutes" --new "TTL of 5 minutes"
# --all replaces every occurrence, e.g. a renamed term
slashdocs docs edit doc_123 --all --old "Cache design" --new "Cache plan"
slashdocs docs comments resolve doc_123 cmt_1 cmt_2
```

## Service accounts

```bash
slashdocs sa create report-bot
slashdocs sa key create sa_123 --name prod-ci
slashdocs sa key revoke sa_123 sak_123
```

Disable all `sa` commands in a packaged environment:

```bash
SLASHDOCS_DISABLE_SA_COMMANDS=1 slashdocs sa list
```

## Skills

Reinstall the agent skill that is bundled with the CLI:

```bash
slashdocs skills update
```

The command installs the `slashdocs` skill into `~/.agents/skills/slashdocs/SKILL.md` and `~/.claude/skills/slashdocs/SKILL.md`. The skill comes from the CLI binary, not from the server. Each CLI update also installs the skill of the new version.

## Updates

The CLI updates itself from the server it uses. It installs only a newer release that the slashdocs signing private key signs, so a server cannot make the CLI run code that the maintainers did not release. Builds get the matching public key at build time. See [docs/releasing.md](../docs/releasing.md#cli-signing-keys).

## Output

Use `--json` for machine-readable output. Without `--json`, commands print concise human-readable summaries.

With `--json`, stdout holds exactly one JSON value:

- The response of the server, when it has a JSON body.
- `{"ok": true}`, when the server returns no body. A status line, such as the result of `context use`, is `{"ok": true, "message": "..."}`.
- A JSON string, when the result is not JSON, such as the HTML of `docs pull` or `docs versions html`.
- `{"items": [...]}` for `docs comments resolve` and `reopen`, with one item for each comment: the comment, or its error with its `id`. The command tries every comment.
- `{"error": {"code", "message", "details"}}` when the command fails. An API error is the error response of the server, with its code and details, such as `current_version_id` on a `version_conflict`. Other errors have the code `usage`, `network`, `api_error`, or `cli_error`.

The exit code does not change, and stderr still gets the error text. `--quiet` removes the stdout output.

## Exit codes

- `0`: success
- `1`: generic error
- `2`: usage error
- `3`: auth/permission error
- `4`: not found
- `5`: version conflict
- `6`: network error
