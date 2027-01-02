# Key-value data

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/documents/{id}/kv

List the key-value data of a document.

Deprecated: the key-value data is planned for removal.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DocumentKVSnapshot](objects.md#documentkvsnapshot) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## PATCH /v1/documents/{id}/kv

Change the key-value data of a document.

Deprecated: the key-value data is planned for removal.

Sets and deletes keys together. A key has 1 to 128 characters of A-Z, a-z, 0-9, dot, underscore, colon and hyphen, and a value is any JSON of at most 64 KiB. A null value deletes the key. A request has at most 256 keys and 256 KiB. The caller needs the editor role.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | object | Yes | The values to set by key, and the keys to delete |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `delete` | array of string |  |
| `set` | object |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DocumentKVPatchResult](objects.md#documentkvpatchresult) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 413 Request Entity Too Large | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/documents/{id}/kv/events

Stream the live events of a document.

Deprecated: this endpoint is planned for removal with the key-value data.

A stream of server-sent events. The id of an event is its revision, and an event that is not stored has none. A client resumes after a revision with after_revision or the Last-Event-ID header, the later of the two.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `after_revision` | query | integer | No | Revision to resume after. Omit it to start at the live edge |
| `Last-Event-ID` | header | integer | No | Revision to resume after |
| `session` | query | string | No | Viewer session: 8 to 64 characters of A-Z, a-z, 0-9, _ and - |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | string |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

Content type of the response: `text/event-stream`.
