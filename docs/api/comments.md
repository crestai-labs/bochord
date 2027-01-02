# Comments

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/documents/{id}/comments

List comments.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `status` | query | string | No | Thread status: open or resolved. Empty or all lists every thread. Replies travel with their thread. |
| `version_id` | query | string | No | Version ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfCommentResponse](objects.md#listofcommentresponse) |  |

## POST /v1/documents/{id}/comments

Create comment.

Requests with non-empty mentions must use Content-Type application/vnd.bochord.comment-mentions+json so mixed-version deployments fail closed instead of dropping metadata.

The anchor is a text anchor with a non-empty quote, or a point: anchor.point names an element by target (its data-bochord-target value or id), path (its child-index path under the body), or both, and x and y are fractions of its box, from 0 to 1 inside it and from -1000 to 1000 in all. A point may also give page_x and page_y, the spot in CSS pixels from the top left of the page, with viewport_w, the viewport width: they place the pin when a later version no longer has the element, and they alone put a point on the body. The text fields of a point hold the start of the element's text, which finds the element again after the document changes.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment` | body | [CreateCommentRequest](objects.md#createcommentrequest) | Yes | Comment body, anchor, and structured mentions |

Content type of the request: `application/json`, `application/vnd.bochord.comment-mentions+json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CommentResponse](objects.md#commentresponse) |  |

## PATCH /v1/documents/{id}/comments/{comment_id}

Update comment.

Any request containing the mentions key, including an empty array, must use Content-Type application/vnd.bochord.comment-mentions+json so mixed-version deployments fail closed. An anchor with a point moves a point comment to a new spot. Text comments follow their text.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Comment ID |
| `update` | body | [PatchCommentRequest](objects.md#patchcommentrequest) | Yes | Fields to update; omitted mentions are preserved unless the body changes |

Content type of the request: `application/json`, `application/vnd.bochord.comment-mentions+json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [CommentResponse](objects.md#commentresponse) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) | comment_changed: the body is no longer base_body |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/documents/{id}/comments/{comment_id}

Delete comment.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Comment ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## PUT /v1/documents/{id}/comments/{comment_id}/reactions/{emoji}

Add comment reaction.

Adds the caller's reaction to a comment or reply. Repeating the same reaction is a no-op.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Comment ID |
| `emoji` | path | string: `+1`, `-1`, `laugh`, `hooray`, `confused`, `heart`, `rocket`, `eyes`, `plus` | Yes | Reaction slug |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## DELETE /v1/documents/{id}/comments/{comment_id}/reactions/{emoji}

Remove comment reaction.

Removes the caller's reaction from a comment or reply. Removing an absent reaction is a no-op.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Comment ID |
| `emoji` | path | string: `+1`, `-1`, `laugh`, `hooray`, `confused`, `heart`, `rocket`, `eyes`, `plus` | Yes | Reaction slug |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## PUT /v1/documents/{id}/comments/{comment_id}/read

Mark comment thread read.

Sets the caller's read time of a thread to now. The thread then shows as read to the caller until someone else adds a message to it. Only the thread's first comment takes a mark: a reply id answers 404.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Thread ID, the id of the thread's first comment |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) | not_found: no such thread in the document |

## POST /v1/documents/{id}/comments/{comment_id}/replies

Create comment reply.

Requests with non-empty mentions must use Content-Type application/vnd.bochord.comment-mentions+json so mixed-version deployments fail closed instead of dropping metadata.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `comment_id` | path | string | Yes | Parent Comment ID |
| `reply` | body | [CreateCommentReplyRequest](objects.md#createcommentreplyrequest) | Yes | Reply body and structured mentions |

Content type of the request: `application/json`, `application/vnd.bochord.comment-mentions+json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CommentResponse](objects.md#commentresponse) |  |
