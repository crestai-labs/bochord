# Discovery

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /.well-known/bochord.json

Deployment discovery.

No sign-in is needed.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [DiscoveryResponse](objects.md#discoveryresponse) |  |

Content type of the response: `application/json`.

## GET /commit.txt

Build commit SHA.

No sign-in is needed.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | string |  |

Content type of the response: `text/plain`.

## GET /v1/config

Deployment configuration.

No sign-in is needed.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ConfigResponse](objects.md#configresponse) |  |

Content type of the response: `application/json`.
