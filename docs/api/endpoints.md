# All endpoints

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## Admin

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/admin/actions`](admin.md#get-v1adminactions) | What the administrators did |
| [`GET /v1/admin/projects`](admin.md#get-v1adminprojects) | List projects (administrators) |
| [`GET /v1/admin/projects/{id}/members`](admin.md#get-v1adminprojectsidmembers) | Members of a project (administrators) |
| [`POST /v1/admin/projects/{id}/owner`](admin.md#post-v1adminprojectsidowner) | Give the project of a stopped person to another (administrators) |
| [`GET /v1/admin/scripts`](admin.md#get-v1adminscripts) | Documents whose scripts may run (administrators) |
| [`POST /v1/admin/scripts/{id}/allow`](admin.md#post-v1adminscriptsidallow) | Allow or revoke the scripts of a document (administrators) |
| [`POST /v1/admin/scripts/{id}/revoke`](admin.md#post-v1adminscriptsidrevoke) | Allow or revoke the scripts of a document (administrators) |
| [`GET /v1/admin/service-accounts`](admin.md#get-v1adminservice-accounts) | List bots (administrators) |
| [`POST /v1/admin/service-accounts/{id}/disable`](admin.md#post-v1adminservice-accountsiddisable) | Stop or start a bot (administrators) |
| [`POST /v1/admin/service-accounts/{id}/enable`](admin.md#post-v1adminservice-accountsidenable) | Stop or start a bot (administrators) |
| [`GET /v1/admin/users`](admin.md#get-v1adminusers) | List users (administrators) |
| [`POST /v1/admin/users/{id}/disable`](admin.md#post-v1adminusersiddisable) | Stop or start a user (administrators) |
| [`POST /v1/admin/users/{id}/enable`](admin.md#post-v1adminusersidenable) | Stop or start a user (administrators) |

## Approvals

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/documents/{id}/approvals`](approvals.md#get-v1documentsidapprovals) | List decisions and aggregate status |
| [`POST /v1/documents/{id}/approvals`](approvals.md#post-v1documentsidapprovals) | Submit or update a decision |
| [`DELETE /v1/documents/{id}/approvals/{approval_id}`](approvals.md#delete-v1documentsidapprovalsapproval_id) | Revoke own decision |
| [`GET /v1/documents/{id}/approvers`](approvals.md#get-v1documentsidapprovers) | List assigned approvers |
| [`POST /v1/documents/{id}/approvers`](approvals.md#post-v1documentsidapprovers) | Assign an approver |
| [`DELETE /v1/documents/{id}/approvers/{approver_id}`](approvals.md#delete-v1documentsidapproversapprover_id) | Remove an approver |

## Auth

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/auth/cli/credentials`](auth.md#get-v1authclicredentials) | List CLI credentials |
| [`DELETE /v1/auth/cli/credentials/{id}`](auth.md#delete-v1authclicredentialsid) | Revoke CLI credential |
| [`POST /v1/auth/cli/exchange`](auth.md#post-v1authcliexchange) | Exchange CLI login code |
| [`GET /v1/auth/google/callback`](auth.md#get-v1authgooglecallback) | OIDC login callback |
| [`GET /v1/auth/google/start`](auth.md#get-v1authgooglestart) | Start OIDC login |
| [`POST /v1/auth/logout`](auth.md#post-v1authlogout) | End the browser session |
| [`GET /v1/auth/oidc/callback`](auth.md#get-v1authoidccallback) | OIDC login callback |
| [`GET /v1/auth/oidc/start`](auth.md#get-v1authoidcstart) | Start OIDC login |
| [`GET /v1/me`](auth.md#get-v1me) | Current principal |
| [`GET /v1/users`](auth.md#get-v1users) | Search users |

## Comments

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/documents/{id}/comments`](comments.md#get-v1documentsidcomments) | List comments |
| [`POST /v1/documents/{id}/comments`](comments.md#post-v1documentsidcomments) | Create comment |
| [`PATCH /v1/documents/{id}/comments/{comment_id}`](comments.md#patch-v1documentsidcommentscomment_id) | Update comment |
| [`DELETE /v1/documents/{id}/comments/{comment_id}`](comments.md#delete-v1documentsidcommentscomment_id) | Delete comment |
| [`PUT /v1/documents/{id}/comments/{comment_id}/reactions/{emoji}`](comments.md#put-v1documentsidcommentscomment_idreactionsemoji) | Add comment reaction |
| [`DELETE /v1/documents/{id}/comments/{comment_id}/reactions/{emoji}`](comments.md#delete-v1documentsidcommentscomment_idreactionsemoji) | Remove comment reaction |
| [`PUT /v1/documents/{id}/comments/{comment_id}/read`](comments.md#put-v1documentsidcommentscomment_idread) | Mark comment thread read |
| [`POST /v1/documents/{id}/comments/{comment_id}/replies`](comments.md#post-v1documentsidcommentscomment_idreplies) | Create comment reply |

## Discovery

| Endpoint | Summary |
| --- | --- |
| [`GET /.well-known/bochord.json`](discovery.md#get-well-knownbochordjson) | Deployment discovery |
| [`GET /commit.txt`](discovery.md#get-committxt) | Build commit SHA |
| [`GET /v1/config`](discovery.md#get-v1config) | Deployment configuration |

## Documents

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/access-requests`](documents.md#get-v1access-requests) | List requests for access to the documents that the caller manages |
| [`GET /v1/documents`](documents.md#get-v1documents) | List documents |
| [`POST /v1/documents`](documents.md#post-v1documents) | Create document |
| [`GET /v1/documents/shared`](documents.md#get-v1documentsshared) | List the documents shared with me |
| [`GET /v1/documents/{id}`](documents.md#get-v1documentsid) | Get document |
| [`PATCH /v1/documents/{id}`](documents.md#patch-v1documentsid) | Update document |
| [`DELETE /v1/documents/{id}`](documents.md#delete-v1documentsid) | Delete document |
| [`GET /v1/documents/{id}/access-requests`](documents.md#get-v1documentsidaccess-requests) | List requests for access to a document |
| [`POST /v1/documents/{id}/access-requests`](documents.md#post-v1documentsidaccess-requests) | Request access to a document |
| [`DELETE /v1/documents/{id}/access-requests/{requester_type}/{requester_id}`](documents.md#delete-v1documentsidaccess-requestsrequester_typerequester_id) | Decline a request for access to a document |
| [`POST /v1/documents/{id}/cursor`](documents.md#post-v1documentsidcursor) | Report the pointer of a viewer |
| [`GET /v1/documents/{id}/headings`](documents.md#get-v1documentsidheadings) | List document headings and shareable links |
| [`GET /v1/documents/{id}/labels`](documents.md#get-v1documentsidlabels) | List the labels of a document |
| [`PUT /v1/documents/{id}/labels`](documents.md#put-v1documentsidlabels) | Replace the labels of a document |
| [`GET /v1/documents/{id}/link`](documents.md#get-v1documentsidlink) | Get a shareable link to a document, comment, or heading |
| [`GET /v1/documents/{id}/live`](documents.md#get-v1documentsidlive) | Connect to the live events of a document over a WebSocket |
| [`POST /v1/documents/{id}/presence`](documents.md#post-v1documentsidpresence) | Report the place of a viewer |
| [`GET /v1/me/inbox`](documents.md#get-v1meinbox) | List what waits on the caller |

## Favorites

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/favorites`](favorites.md#get-v1favorites) | List favorites |
| [`PUT /v1/favorites/{resource_type}/{resource_id}`](favorites.md#put-v1favoritesresource_typeresource_id) | Add a favorite |
| [`DELETE /v1/favorites/{resource_type}/{resource_id}`](favorites.md#delete-v1favoritesresource_typeresource_id) | Remove a favorite |

## Folders

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/folders`](folders.md#get-v1folders) | List or search folders |
| [`POST /v1/folders`](folders.md#post-v1folders) | Create a folder or a project |
| [`GET /v1/folders/{id}`](folders.md#get-v1foldersid) | Get a folder |
| [`PATCH /v1/folders/{id}`](folders.md#patch-v1foldersid) | Rename or move a folder |
| [`DELETE /v1/folders/{id}`](folders.md#delete-v1foldersid) | Delete a folder |
| [`GET /v1/folders/{id}/documents`](folders.md#get-v1foldersiddocuments) | List the documents of a folder |
| [`POST /v1/folders/{id}/documents`](folders.md#post-v1foldersiddocuments) | Move a document into a folder |
| [`DELETE /v1/folders/{id}/documents/{doc_id}`](folders.md#delete-v1foldersiddocumentsdoc_id) | Move a document out of a folder to the root |
| [`POST /v1/folders/{id}/owner`](folders.md#post-v1foldersidowner) | Transfer a project |
| [`GET /v1/projects`](folders.md#get-v1projects) | List projects |
| [`GET /v1/projects/personal`](folders.md#get-v1projectspersonal) | Get My project |

## Grants

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/documents/{id}/access`](grants.md#get-v1documentsidaccess) | List who has access to a document |
| [`POST /v1/documents/{id}/grants`](grants.md#post-v1documentsidgrants) | Create document grant |
| [`PATCH /v1/documents/{id}/grants/{grant_id}`](grants.md#patch-v1documentsidgrantsgrant_id) | Update document grant |
| [`DELETE /v1/documents/{id}/grants/{grant_id}`](grants.md#delete-v1documentsidgrantsgrant_id) | Delete document grant |
| [`GET /v1/folders/{id}/access`](grants.md#get-v1foldersidaccess) | List who has access to a folder |
| [`POST /v1/folders/{id}/grants`](grants.md#post-v1foldersidgrants) | Create folder grant |
| [`PATCH /v1/folders/{id}/grants/{grant_id}`](grants.md#patch-v1foldersidgrantsgrant_id) | Update folder grant |
| [`DELETE /v1/folders/{id}/grants/{grant_id}`](grants.md#delete-v1foldersidgrantsgrant_id) | Delete folder grant |

## Key-value data

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/documents/{id}/kv`](kv.md#get-v1documentsidkv) | List the key-value data of a document (deprecated) |
| [`PATCH /v1/documents/{id}/kv`](kv.md#patch-v1documentsidkv) | Change the key-value data of a document (deprecated) |
| [`GET /v1/documents/{id}/kv/events`](kv.md#get-v1documentsidkvevents) | Stream the live events of a document (deprecated) |

## Render

| Endpoint | Summary |
| --- | --- |
| [`GET /print/{id}/{version_id}`](render.md#get-printidversion_id) | Render a version for printing |
| [`GET /v/{id}/{version_id}`](render.md#get-vidversion_id) | Render version wrapper |

## Service accounts

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/service-accounts`](service-accounts.md#get-v1service-accounts) | List service accounts |
| [`POST /v1/service-accounts`](service-accounts.md#post-v1service-accounts) | Create service account |
| [`GET /v1/service-accounts/transfers`](service-accounts.md#get-v1service-accountstransfers) | List service account ownership transfers |
| [`POST /v1/service-accounts/transfers/{id}/accept`](service-accounts.md#post-v1service-accountstransfersidaccept) | Accept ownership transfer |
| [`POST /v1/service-accounts/transfers/{id}/decline`](service-accounts.md#post-v1service-accountstransfersiddecline) | Decline ownership transfer |
| [`PATCH /v1/service-accounts/{id}`](service-accounts.md#patch-v1service-accountsid) | Update service account |
| [`GET /v1/service-accounts/{id}/keys`](service-accounts.md#get-v1service-accountsidkeys) | List service account keys |
| [`POST /v1/service-accounts/{id}/keys`](service-accounts.md#post-v1service-accountsidkeys) | Create service account key |
| [`DELETE /v1/service-accounts/{id}/keys/{key_id}`](service-accounts.md#delete-v1service-accountsidkeyskey_id) | Revoke service account key |
| [`POST /v1/service-accounts/{id}/transfer`](service-accounts.md#post-v1service-accountsidtransfer) | Initiate service account ownership transfer |

## Versions

| Endpoint | Summary |
| --- | --- |
| [`GET /v1/documents/{id}/changes`](versions.md#get-v1documentsidchanges) | Get the operations after a seq |
| [`POST /v1/documents/{id}/edits`](versions.md#post-v1documentsidedits) | Edit document text |
| [`POST /v1/documents/{id}/ops`](versions.md#post-v1documentsidops) | Write an operation of the browser editor |
| [`GET /v1/documents/{id}/versions`](versions.md#get-v1documentsidversions) | List versions |
| [`POST /v1/documents/{id}/versions`](versions.md#post-v1documentsidversions) | Create version |
| [`GET /v1/documents/{id}/versions/{version_id}`](versions.md#get-v1documentsidversionsversion_id) | Get version metadata |
| [`GET /v1/documents/{id}/versions/{version_id}/html`](versions.md#get-v1documentsidversionsversion_idhtml) | Get version HTML |
| [`POST /v1/documents/{id}/versions/{version_id}/print-token`](versions.md#post-v1documentsidversionsversion_idprint-token) | Create print token |
| [`POST /v1/documents/{id}/versions/{version_id}/render-token`](versions.md#post-v1documentsidversionsversion_idrender-token) | Create render token |
| [`POST /v1/documents/{id}/versions/{version_id}/restore`](versions.md#post-v1documentsidversionsversion_idrestore) | Restore version |
