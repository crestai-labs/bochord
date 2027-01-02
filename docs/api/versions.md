# Versions

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/documents/{id}/changes

Get the operations after a seq.

For the browser, which follows the document while other people edit it. ops are the operations after the seq after, in order. Each one is a list of replacements on the source before it: start and end count UTF-8 bytes, and end is exclusive. The caller applies them in order to the source at after, and then has the source at seq, the live document. sum is the CRC-32 (IEEE) of the UTF-8 bytes of that source. typed is true when the browser editor made every one of the operations. authors made them, and the author of the newest comes first. The response is 409 stale when the log no longer holds every operation after the seq: load the document again.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `after` | query | integer | Yes | Seq of the source that the caller has |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DocumentChanges](objects.md#documentchanges) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 422 Unprocessable Entity | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/documents/{id}/edits

Edit document text.

Applies exact find-and-replace edits to the live document on the server and saves the result as a new version. Each old_string must occur exactly once. The edits apply in order, and either all apply or none do. The HTML is never parsed, so everything else stays byte-for-byte the same. When the edits together leave the document as it is, the response is 200 with unchanged set and the current version.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | [EditDocumentRequest](objects.md#editdocumentrequest) | Yes | Edits |

Content type of the request: `application/json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [EditDocumentResponse](objects.md#editdocumentresponse) |  |
| 201 Created | [EditDocumentResponse](objects.md#editdocumentresponse) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 422 Unprocessable Entity | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/documents/{id}/ops

Write an operation of the browser editor.

For the browser editor. Applies replacements by position in the source at base_seq to the live document. start and end count UTF-8 bytes, end is exclusive, and old_html must be the source from start to end at base_seq. Replacements are in order and do not overlap. A replacement whose old_html is its new_html changes nothing: the server drops it, and others never holds one. The operation makes no version: the first operation after a sealed version opens the next version, and the server seals it after 10 minutes with no operation, or before a write that is not typing. When the document had operations after base_seq, the replacements move over them, and others holds those operations in order, as they apply to the source that the caller made (the source at base_seq with its replacements). Text that both put in at one point stays twice, text that either takes out goes, and two replacements of the same words both stay whole, the later one first. sum is the CRC-32 (IEEE) of the UTF-8 bytes of the source at seq: a caller whose source has another sum loads the document again. A retry with the same client_op_id applies nothing and gets the answer of the first attempt. When the server no longer has that answer, the response is 409 stale with details.applied set: the document has the operation, so the caller gets the live document and does not send that text again. summary holds at most 200 characters. The response is 409 stale when the log no longer holds the operations after base_seq, or when base_seq is more than 2000 operations behind: get the live document, and send the text that is not sent yet again on its seq.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `body` | body | [OperationRequest](objects.md#operationrequest) | Yes | Operation |

Content type of the request: `application/json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [OperationResult](objects.md#operationresult) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 413 Request Entity Too Large | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 422 Unprocessable Entity | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/documents/{id}/versions

List versions.

A version is a checkpoint: a burst of editing in the browser, a push, an edit or a restore. The newest version is open while people type in it: its change_summary then says what changed up to now, and it is not in the list while its content is that of the version before. edited_at is the time of the last operation of a version, or created_at when the server holds none. authors are its creator and the people whose operations it holds.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfVersion](objects.md#listofversion) |  |

## POST /v1/documents/{id}/versions

Create version.

Saves the uploaded HTML, which must be valid UTF-8, as a new version. When people changed the document after the base, the changes from the base to the upload move onto the live document, and the response has rebased set: the new version is then not the uploaded file. When the upload changes text that people changed after the base, the response is 409 version_conflict and their text stays: get the document and make the change again. details.text, when set, is the sentence that holds that text, in plain words, so that a person can find the place. When the upload is the document as it is, the response is 200 with unchanged set and the current version: no version is made. The base is the content of the base version, when the request has no base_seq or the seq of that version. With a base_seq before the seq of the base version, the base is the document at base_seq: the file was made from the version while it was open. The response is 409 stale when the base is an open version with no base_seq, or when the server no longer has the document at base_seq. It is 422 base_version_not_found when base_version_id is not a version of the document.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `base_version_id` | form | string | Yes | Base version ID |
| `change_summary` | form | string | No | Change summary |
| `base_seq` | form | integer | No | Seq of the base version that the file was made from, from the X-Bochord-Seq header of its HTML. Necessary when that version was open. |
| `file` | form | file | Yes | HTML file |

Content type of the request: `multipart/form-data`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [CreateVersionResponse](objects.md#createversionresponse) |  |
| 201 Created | [CreateVersionResponse](objects.md#createversionresponse) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 413 Request Entity Too Large | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 422 Unprocessable Entity | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/documents/{id}/versions/{version_id}

Get version metadata.

The change_summary of the open version says what changed up to now.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Version](objects.md#version) |  |

## GET /v1/documents/{id}/versions/{version_id}/html

Get version HTML.

Gives the content of the version. For the open version that is the live document, and no read seals a version. The header X-Bochord-Seq has the seq of the HTML: send it as base_seq with a push that was made from this HTML. With seq, gives the source at that seq. The response is 409 stale for a seq that the version can no longer give.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |
| `seq` | query | integer | No | Seq of the source |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | string |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

Content type of the response: `text/html`.

Header of the 200 response: `X-Bochord-Seq` (integer). Seq of the HTML.

## POST /v1/documents/{id}/versions/{version_id}/print-token

Create print token.

For the pages of the browser app, with no promise of compatibility.

Gives a URL that shows the version for printing. The URL works for 2 minutes.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [RenderTokenResponse](objects.md#rendertokenresponse) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/documents/{id}/versions/{version_id}/render-token

Create render token.

Gives a URL that renders the version, and the seq of the source that the URL renders. For an open version that is the seq of the live document now.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [RenderTokenResponse](objects.md#rendertokenresponse) |  |

## POST /v1/documents/{id}/versions/{version_id}/restore

Restore version.

Saves the content of an earlier version as the newest version, as an edit by the caller. History keeps every version, so a restore can itself be undone by restoring again. When the document has that content now, the response is 200 with unchanged set and the current version.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID to restore |
| `body` | body | [RestoreVersionRequest](objects.md#restoreversionrequest) | No | Change summary |

Content type of the request: `application/json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [CreateVersionResponse](objects.md#createversionresponse) |  |
| 201 Created | [CreateVersionResponse](objects.md#createversionresponse) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |
