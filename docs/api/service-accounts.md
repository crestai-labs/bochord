# Service accounts

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/service-accounts

List service accounts.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfServiceAccount](objects.md#listofserviceaccount) |  |

## POST /v1/service-accounts

Create service account.

Content type of the request: `application/json`.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CreateServiceAccountResponse](objects.md#createserviceaccountresponse) |  |

Content type of the response: `application/json`.

## GET /v1/service-accounts/transfers

List service account ownership transfers.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfOwnershipTransfer](objects.md#listofownershiptransfer) |  |

## POST /v1/service-accounts/transfers/{id}/accept

Accept ownership transfer.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Transfer ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [OwnershipTransfer](objects.md#ownershiptransfer) |  |

## POST /v1/service-accounts/transfers/{id}/decline

Decline ownership transfer.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Transfer ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## PATCH /v1/service-accounts/{id}

Update service account.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ServiceAccount](objects.md#serviceaccount) |  |

## GET /v1/service-accounts/{id}/keys

List service account keys.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfServiceAccountKey](objects.md#listofserviceaccountkey) |  |

## POST /v1/service-accounts/{id}/keys

Create service account key.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [CreatedServiceAccountKey](objects.md#createdserviceaccountkey) |  |

## DELETE /v1/service-accounts/{id}/keys/{key_id}

Revoke service account key.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |
| `key_id` | path | string | Yes | Key ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## POST /v1/service-accounts/{id}/transfer

Initiate service account ownership transfer.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Service account ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [OwnershipTransfer](objects.md#ownershiptransfer) |  |
