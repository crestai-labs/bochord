# Configure sign-in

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

## Google, step by step (Google Cloud Console)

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

## Generic OIDC providers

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

## The org and its login gate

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
