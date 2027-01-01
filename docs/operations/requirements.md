# Requirements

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
commands in
[Disabling users and revoking sessions](users.md). An allowed document renders under the rules of the paragraph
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
