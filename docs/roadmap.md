# Roadmap

Bochord (`crestai-labs/bochord`) builds on SlashDocs (razorpay/slashdocs) v0.5.4 by Razorpay, and changes it so that CrestAI can share HTML documents safely inside the company.

Three principles guide the work:

- Make it safe to run in production first. Removals and more ways to sign in come later.
- Documents without JavaScript are the default. Scripts are allowed per document, only where a document needs them.
- A document is published as one HTML file. Documents of several files and sources kept in Git will not be built.

## Stages

| Stage | Work                                                                                                                                                                                                         | Done when                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 0     | Required fixes (an origin per document, the `__Host-` cookie, no framing, revocation of users and tokens)                                                                                                    | Done (PR #1)                                                         |
| 1     | The base for production: HTTPS inside the tailnet. The app and the render origin are on separate hostnames of the tailnet                                                                                    | Documents render over HTTPS                                          |
| 2     | Reduce the attack surface: remove MCP and OAuth, `bochord local`, the automatic update of the CLI, the landing page, Helm, the public mode, and the integrations (Slack, Google Chat, GitHub, Google Groups) | Done (PR #11)                                                        |
| 3     | Render without scripts by default. Add `bochord inline` (embeds local CSS, images and scripts, and rewrites links between pages)                                                                             | Done (PR #10). Whether to retire Strats Pages is an operational call |
| 4     | The remaining gaps: an editor can change the comments of others, CLI tokens and service account keys do not expire, and no command moves the service accounts of a disabled user                             | Every finding of the audit is closed                                 |
| 5     | More users: an own domain with a wildcard certificate turns on the origin per document. Sign-in grows from ID and password for a few people, to an identity provider, to access from outside                 | Decided stage by stage                                               |
| 6     | Large removals: the KV API of documents, approvals, and the screens for editing together in the browser                                                                                                      | About 40% less code to maintain                                      |

## Notes

- While there is one user, a tailnet domain (`*.ts.net`) is enough. A tailnet cannot serve wildcard hostnames, so the origin per document is not available, and all documents share one render origin. A document without scripts cannot read other documents, so the shared origin matters only for documents whose scripts are allowed.
- Before a second user joins, or documents of another team are published, finish the origin per document of stage 5.
- Stage 3 allows only the wrapper's script, with a CSP nonce. Removing `allow-scripts` from the sandbox was rejected, because the event listeners for comments then stop working in WebKit.
- `bochord inline` does not render math, so that the CLI does not have to carry KaTeX. The author renders it to MathML before publishing, with `output: "mathml"` of KaTeX. MathML needs no scripts and no font downloads.
- Stage 6 removes only the screens for editing together. Saving versions and carrying comment positions over depend on the server's operation log (`live.go`, `internal/textedit`, `comment_follow.go`), so it stays.
- The amount of code that can be removed is an estimate, not a number from an actual removal and build.
