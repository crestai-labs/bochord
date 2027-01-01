# Disabling users and revoking sessions

Lock out a person who left, or end the sessions of a leaked credential, with
the `users` commands of the server binary. They connect to `DATABASE_URL`
directly, so run them where the server's environment is set (for example,
`kubectl exec deploy/bochord -- bochord-server users list`), against a
database that a server of the same release has migrated.

```bash
bochord-server users list                     # email, id, status
bochord-server users disable alice@acme.com
bochord-server users enable alice@acme.com
bochord-server users revoke-sessions alice@acme.com
```

`revoke-sessions` ends, at once:

- the browser sessions issued before the command,
- every CLI token of the user,
- the CLI sign-ins not yet completed.

The user can sign in again and gets new credentials.

`disable` does the same, and the user can no longer sign in or use any
credential. The keys of the service accounts that the user owns stop working
too. The user's name
still shows on their documents and comments. `enable` lets the user sign in
again; the revoked credentials stay revoked, and the service account keys work
again.

Render and print links, which last a few minutes, are not revoked.
Accepting a service account transfer revokes the keys of the service account,
so the previous owner cannot keep using them. The new owner creates new keys.
