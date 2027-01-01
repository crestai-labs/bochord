# Administrators

`BOCHORD_ADMIN_EMAILS` names the administrators of the deployment, by the email
address they sign in with (any case):

```bash
BOCHORD_ADMIN_EMAILS=alice@acme.com,bob@acme.com
```

An administrator gets Administration in the account menu (`/app/admin`) and the
`/v1/admin` API; anyone else gets neither (404). Remove an address and restart the server: that person is no
longer an administrator. Nothing else makes one, and a bot never is one, even
a bot that an administrator owns.

An administrator sees who can reach what, never what is in it:

- Users: email, name, first and last sign-in, status, and how many projects
  and bots each owns. Stop or start a user. A stopped user is locked out as by
  `bochord-server users disable`, and the keys of their bots stop working. An
  administrator cannot stop themselves.
- Bots: address, owner, creation, status, and the last use of a key. Stop or
  start a bot. The owner cannot start a bot that an administrator stopped.
- Projects: name, owner, members and their roles, documents, last change. Of
  My project of each person, only its owner and the number of documents. Give
  the project of a stopped person (one who left) to another person who signed
  in; the project of an active owner does not move.
- Scripts: the documents whose scripts may run (`BOCHORD_RENDER_SCRIPTS=per-document`),
  by ID, project, owner and when they were allowed; the title only of a
  document the administrator may read. Revoke any of them. Allow the scripts of
  a document the administrator may read, as `bochord-server docs allow-scripts`
  does.

Being an administrator opens no document, folder, comment, version or search
result: the other routes treat an administrator as anyone else. The
administration shows no document titles, no names of folders below a project,
no bodies and no comments.

Each action of an administrator is recorded: who, when, what, and on whom. The
newest 200 show at the bottom of the Administration page
(`GET /v1/admin/actions`).
