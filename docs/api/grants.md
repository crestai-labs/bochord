# Grants

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/documents/{id}/access

List who has access to a document.

Each principal with its highest role, and the grants that the role comes from. current_role is the role of the caller.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [AccessResponse](objects.md#accessresponse) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/documents/{id}/grants

Create document grant.

Shares one document. The caller needs the editor role on it; an admin of its project has that role. A grant on a document gives at most editor.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `grant` | body | [GrantInput](objects.md#grantinput) | Yes | Grant target and role |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CreateGrantResponse](objects.md#creategrantresponse) |  |

## PATCH /v1/documents/{id}/grants/{grant_id}

Update document grant.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `grant_id` | path | string | Yes | Grant ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Grant](objects.md#grant) |  |

## DELETE /v1/documents/{id}/grants/{grant_id}

Delete document grant.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `grant_id` | path | string | Yes | Grant ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## GET /v1/folders/{id}/access

List who has access to a folder.

Each principal with its highest role, and the grants that the role comes from. current_role is the role of the caller.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [AccessResponse](objects.md#accessresponse) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/folders/{id}/grants

Create folder grant.

Adds a member to a project. The caller needs the admin role on the project. A folder below a project takes no grants: share the project. Admin is for a person or a bot, not for everyone.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `grant` | body | [ProjectGrantInput](objects.md#projectgrantinput) | Yes | Grant target and role |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [Grant](objects.md#grant) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## PATCH /v1/folders/{id}/grants/{grant_id}

Update folder grant.

Changes the role of a member of a project. The caller needs the admin role on the project. Only a grant on a project gives admin.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `grant_id` | path | string | Yes | Grant ID |
| `body` | body | object | Yes | The new role: viewer, commenter, editor or admin |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `role` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Grant](objects.md#grant) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/folders/{id}/grants/{grant_id}

Delete folder grant.

Removes a member of a project, or a grant that a folder below a project kept from before. The caller needs the admin role on the project.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `grant_id` | path | string | Yes | Grant ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
