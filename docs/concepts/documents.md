# Documents

A document is one self-contained HTML file with a stable URL. Agents and people write it elsewhere and publish it as finished HTML.

## Versions

Every push, upload, API edit and restore makes a new version, and the history keeps them all. People with the editor role can also edit the text in the browser, several at once. One sitting of edits is one version. When a push and the edits of other people change different text, the server merges them. When they change the same text, the push is refused.

The URL of the document always shows the current version. The history previews and restores the others.

## Projects and folders

A document lives in a project, which is a folder at the top. Folders hold documents and other folders. My project of each person is private to them.

## Access

Access is granted on a folder or a document, to a person, a service account, or everyone in the organization:

| Role      | Can                              |
| --------- | -------------------------------- |
| Viewer    | Read the document                |
| Commenter | Also comment                     |
| Editor    | Also edit and push a new version |

A project also has admins, who manage its members and settings.

Every reader signs in. The operator can have the server share each new document with everyone (`BOCHORD_DEFAULT_DOC_PERMISSION` in [Environment variables](../operations/environment-variables.md#optional)). By default it does not.

## Rendering

The server treats every document as untrusted. It renders the document in a sandboxed frame on a separate origin, and the document's own scripts do not run unless the operator allows them. See [Requirements](../operations/requirements.md) for the rules and how to allow scripts.
