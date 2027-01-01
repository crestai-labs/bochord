# Admin

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/admin/actions

What the administrators did.

The newest 200 records of what the administrators did, the newest first. Only an administrator of the deployment; 404 for anyone else.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAdminAction](objects.md#listofadminaction) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/admin/projects

List projects (administrators).

Every project with its owner, its members, the documents in it and the last change. Of My project of each person, only that it exists, its owner and the number of documents. Never the names of the folders or documents in a project. Only an administrator of the deployment; 404 for anyone else.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAdminProject](objects.md#listofadminproject) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/admin/projects/{id}/members

Members of a project (administrators).

The owner and each grant on a shared project, the highest role first. 404 for My project.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Project ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAdminMember](objects.md#listofadminmember) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/projects/{id}/owner

Give the project of a stopped person to another (administrators).

Only for a shared project whose owner is a stopped person, as one who left; 409 owner_active otherwise. The new owner is a person who signed in and is not stopped. The previous owner stays as an editor. The change is recorded with the administrator.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Project ID |
| `body` | body | object | Yes | Email address of the new owner |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `address` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/admin/scripts

Documents whose scripts may run (administrators).

Each document whose scripts may run, with its project, its owner and when it was allowed. The title only of a document that the administrator may read.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [AdminScriptsResponse](objects.md#adminscriptsresponse) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/scripts/{id}/allow

Allow or revoke the scripts of a document (administrators).

revoke renders the document without its scripts. allow lets them run, only for a document that the administrator may read; 404 otherwise. Both are recorded.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/scripts/{id}/revoke

Allow or revoke the scripts of a document (administrators).

revoke renders the document without its scripts. allow lets them run, only for a document that the administrator may read; 404 otherwise. Both are recorded.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/admin/service-accounts

List bots (administrators).

Every bot with its owner, when it was made, whether it is stopped and by whom, and when a key of it was used last. Only an administrator of the deployment; 404 for anyone else.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAdminServiceAccount](objects.md#listofadminserviceaccount) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/service-accounts/{id}/disable

Stop or start a bot (administrators).

disable stops the bot: its keys stop working, and its owner cannot start it again. enable starts it again.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/service-accounts/{id}/enable

Stop or start a bot (administrators).

disable stops the bot: its keys stop working, and its owner cannot start it again. enable starts it again.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/admin/users

List users (administrators).

Every user, signed in or not, with the first and the last sign-in, whether they are stopped, and how many shared projects and bots each owns. Only an administrator of the deployment; 404 for anyone else.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfAdminUser](objects.md#listofadminuser) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/users/{id}/disable

Stop or start a user (administrators).

disable stops the user: they cannot sign in, and their sessions, CLI and MCP tokens, and the keys of the bots they own stop working. enable lets them sign in again; the ended sessions and tokens stay ended. An administrator cannot stop themselves.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | User ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/admin/users/{id}/enable

Stop or start a user (administrators).

disable stops the user: they cannot sign in, and their sessions, CLI and MCP tokens, and the keys of the bots they own stop working. enable lets them sign in again; the ended sessions and tokens stay ended. An administrator cannot stop themselves.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | User ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
