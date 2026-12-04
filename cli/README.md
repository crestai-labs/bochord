# bochord CLI

`bochord` is the scriptable CLI for the bochord HTML review service.

## Install from source

```bash
go build -o bin/bochord ./cli
```

## Auth

```bash
bochord auth login bochord.example.com       # log in to your bochord server
bochord auth login                          # reuses the active context's server
bochord auth whoami
bochord auth logout                         # revokes server credential by default
BOCHORD_NO_KEYCHAIN=1 bochord auth login ... # force file-only token storage
```

There is no built-in default server. Installing via `curl https://<your-server>/install.sh | sh` preconfigures the CLI to use that server; otherwise pass the server URL to `bochord auth login`, use `--server`, or set `BOCHORD_SERVER`.

Self-hosted login only needs the server URL. The server owns the OIDC configuration (generic `BOCHORD_OIDC_*` variables or the Google aliases); the CLI uses server-mediated loopback PKCE.

On a remote shell, such as over SSH, run `bochord auth login <server> --no-browser` and open the printed URL in a browser on your computer. After you sign in, the browser fails to open `http://127.0.0.1:<port>/callback?...`. Paste that full URL into the waiting CLI and press Enter. The CLI accepts only the URL with the state of this login, and it exchanges the code with a PKCE verifier that never leaves the CLI.

By default, login stores the secret token in the OS keychain when available and keeps only metadata plus a `token_ref` in `~/.config/bochord/config.json`. If the keychain is unavailable, it falls back to storing the token in the config file with `0600` permissions. Set `BOCHORD_NO_KEYCHAIN=1` to force file-only storage.

For CI/bots:

```bash
export BOCHORD_SERVER=https://bochord.example.com
export BOCHORD_TOKEN=bochord_sa_...
```

## Core agent loop

```bash
bochord docs list
bochord docs list 'incident author:alice@example.com labels:api,review in:"Product Specs"'
bochord docs list 'author:/@example\.com$/ labels:/^api-/'
bochord docs labels set doc_123 api review-ready
bochord docs labels list doc_123
bochord docs pull doc_123 --out report.html
bochord docs comments list doc_123 --json > review.json
# edit report.html
bochord docs push doc_123 report.html --summary "Address review comments"
# or change only the text that needs it, without uploading the file
bochord docs edit doc_123 --old "TTL of 10 minutes" --new "TTL of 5 minutes"
# --all replaces every occurrence, e.g. a renamed term
bochord docs edit doc_123 --all --old "Cache design" --new "Cache plan"
bochord docs comments resolve doc_123 cmt_1 cmt_2
```

## Service accounts

```bash
bochord sa create report-bot
bochord sa key create sa_123 --name prod-ci
bochord sa key revoke sa_123 sak_123
```

Disable all `sa` commands in a packaged environment:

```bash
BOCHORD_DISABLE_SA_COMMANDS=1 bochord sa list
```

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
