# Favorites

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/favorites

List favorites.

The documents and folders that the caller marked as favorites.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfFavorite](objects.md#listoffavorite) |  |

## PUT /v1/favorites/{resource_type}/{resource_id}

Add a favorite.

The caller needs the viewer role on the document or the folder.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `resource_type` | path | string: `document`, `folder` | Yes | Kind of the resource |
| `resource_id` | path | string | Yes | Document ID or folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/favorites/{resource_type}/{resource_id}

Remove a favorite.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `resource_type` | path | string: `document`, `folder` | Yes | Kind of the resource |
| `resource_id` | path | string | Yes | Document ID or folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
