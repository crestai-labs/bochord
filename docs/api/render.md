# Render

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /print/{id}/{version_id}

Render a version for printing.

For the pages of the browser app, with no promise of compatibility.

No sign-in is needed.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |
| `token` | query | string | Yes | Print token |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | string |  |
| 401 Unauthorized | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

Content type of the response: `text/html`.

## GET /v/{id}/{version_id}

Render version wrapper.

No sign-in is needed.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version_id` | path | string | Yes | Version ID |
| `token` | query | string | Yes | Render token |
| `seq` | query | integer | No | Seq of the source to render. Without it, or when the server no longer has that seq, the content of the version. |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | string |  |

Content type of the response: `text/html`.
