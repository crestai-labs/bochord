# Documents

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/access-requests

List requests for access to the documents that the caller manages.

The newest first, across every document on which the caller manages access. Each request names its document.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfDocumentAccessRequest](objects.md#listofdocumentaccessrequest) |  |

## GET /v1/documents

List documents.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `q` | query | string | No | Slack-style search of titles and text: words, \\ |
| `tz` | query | string | No | IANA time zone for date modifiers; defaults to UTC |
| `label` | query | string | No | Deprecated exact label filter; use q=label:\<label> |
| `limit` | query | integer | No | Page size: 25 by default, 100 at most |
| `offset` | query | integer | No | The number of documents to skip |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DocumentListResponse](objects.md#documentlistresponse) |  |

Content type of the response: `application/json`.

## POST /v1/documents

Create document.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `title` | form | string | Yes | Document title |
| `file` | form | file | Yes | Single-file HTML |
| `folder_id` | form | string | Yes | The project, or a folder in one, for the document. The caller needs editor on it. GET /v1/projects/personal gives the ID of My project. |
| `default_permission` | form | string | No | Default sharing applied at create: viewer, commenter, editor or private. Overrides the server-wide default, which does not apply in My project. |

Content type of the request: `multipart/form-data`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CreateDocumentResponse](objects.md#createdocumentresponse) |  |

Content type of the response: `application/json`.

## GET /v1/documents/shared

List the documents shared with me.

The documents that a grant gives to the caller by name, with who shared each and when, the newest first, at most 100. A document in a project that the caller can open is not listed: the project shows it. A grant to everyone or to a group does not list a document.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfSharedDocument](objects.md#listofshareddocument) |  |

Content type of the response: `application/json`.

## GET /v1/documents/{id}

Get document.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Document](objects.md#document) |  |

## PATCH /v1/documents/{id}

Update document.

The owner of the document, or an admin of its project, renames it.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Document](objects.md#document) |  |

## DELETE /v1/documents/{id}

Delete document.

The owner of the document, or an admin of its project, deletes it.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## GET /v1/documents/{id}/access-requests

List requests for access to a document.

The newest first. People who manage access see every request. Other callers see only their own request, so that they know it waits. A grant on the document to the requester removes the request.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAccessRequest](objects.md#listofaccessrequest) |  |

## POST /v1/documents/{id}/access-requests

Request access to a document.

Records the request for the people who manage access, and notifies the current owner when notifications are enabled. The response does not reveal whether the document or owner exists. Repeated requests are coalesced.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 202 Accepted | map of string to string |  |

## DELETE /v1/documents/{id}/access-requests/{requester_type}/{requester_id}

Decline a request for access to a document.

Removes the request without a grant. The requester can ask again.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `requester_type` | path | string: `user`, `service_account` | Yes | Requester type |
| `requester_id` | path | string | Yes | Requester ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## POST /v1/documents/{id}/cursor

Report the pointer of a viewer.

For the pages of the browser app, with no promise of compatibility.

Relays pointer positions to the other viewers, and does not store them.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | [Cursor](objects.md#cursor) | Yes | The session of the viewer and the points |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/documents/{id}/headings

List document headings and shareable links.

Lists headings in stored HTML. Explicit HTML IDs are preserved. JavaScript-only headings appear in the viewer when created.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version` | query | string | No | Version ID (pins links to this version) |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfHeadingResponse](objects.md#listofheadingresponse) |  |

## GET /v1/documents/{id}/labels

List the labels of a document.

404 with the code feature_disabled when the server has labels turned off.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfString](objects.md#listofstring) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## PUT /v1/documents/{id}/labels

Replace the labels of a document.

Sets all labels of the document, at most 20. A label has 1 to 48 characters: lowercase letters, numbers, dots, underscores and hyphens, and it starts with a letter or a number. Uppercase letters become lowercase. The caller needs the editor role. 404 with the code feature_disabled when the server has labels turned off.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | object | Yes | All labels of the document |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `labels` | array of string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfString](objects.md#listofstring) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/documents/{id}/link

Get a shareable link to a document, comment, or heading.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment` | query | string | No | Comment or reply ID |
| `heading` | query | string | No | Heading ID, including an ID created by document JavaScript |
| `version` | query | string | No | Version ID for a heading or document link |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DocumentLinkResponse](objects.md#documentlinkresponse) |  |

## GET /v1/documents/{id}/live

Connect to the live events of a document over a WebSocket.

For the browser, which shows the live document, its viewers and their cursors. The request upgrades to a WebSocket. The server sends each event of the document as {"id": revision, "event": event}, with the events and the data of GET /v1/documents/{id}/kv/events. id is absent on an event that is not stored. A connection that names after_revision gets the stored events after it first. Each connection then gets the current viewers, and a document event with the seq of the live document and its current version. A viewer with a session sends {"type": "presence", "version", "anchor"} when their place changes, {"type": "cursor", "version", "points"} as their pointer moves, and {"type": "left"} when they go. These have the validation, the size limits and the rate limits of POST /v1/documents/{id}/presence and POST /v1/documents/{id}/cursor, and the server drops a report that fails them. The server lists the viewer while the connection is open, and marks them gone when it closes. A browser connects only from the origin of the server. The server pings each 25 seconds. It closes with code 4403 when the viewer can no longer read the document, and with 1001 when it stops.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `after_revision` | query | integer | No | Revision to resume after. Omit it to start at the live edge |
| `session` | query | string | No | Viewer session: 8 to 64 characters of A-Z, a-z, 0-9, _ and - |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 101 Switching Protocols |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 401 Unauthorized | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/documents/{id}/presence

Report the place of a viewer.

For the pages of the browser app, with no promise of compatibility.

Tells the other viewers which part of the document the caller reads. left marks the viewer as gone.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | [Presence](objects.md#presence) | Yes | The session of the viewer and its place |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/me/inbox

List what waits on the caller.

The newest first, at most 50: each document that the caller approves and did not decide on (kind approval), and each open thread on a document of the caller, that they wrote in, or that mentions them, with a message by someone else after their last read or message (kind thread). It holds only documents that the caller can read now.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfInboxItem](objects.md#listofinboxitem) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |
