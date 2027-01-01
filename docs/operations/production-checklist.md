# Production checklist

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
