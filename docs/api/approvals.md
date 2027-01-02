# Approvals

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/documents/{id}/approvals

List decisions and aggregate status.

Per-approver decisions on the content of a version (current version by default), merged with pending approvers, plus the derived aggregate status. A decision made on an earlier version with the same content counts, and names that version.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `version` | query | string | No | Version ID (defaults to the current version) |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ApprovalsListResponse](objects.md#approvalslistresponse) |  |

## POST /v1/documents/{id}/approvals

Submit or update a decision.

Records the caller's decision on the content of a version. The open version is sealed first. The decision vouches for that content, so every version with the same content shows it. Submitting again replaces the previous decision on that content. A rejection needs a note unless the caller has open comment threads on the document (the comments say what to change). Returns 409 version_superseded when the document's content changed since that version, or when seq, the seq that the page of the caller shows, is not the seq of the live document, or when another person typed in the document in the last 10 seconds: the message then says to approve when they are done. With no seq, as from the CLI, the decision is on the live document, and version_id in the answer names the sealed version. A decision on an open version that holds the text of the version before it is for that version.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ApprovalResponse](objects.md#approvalresponse) |  |
| 201 Created | [ApprovalResponse](objects.md#approvalresponse) |  |
| 429 Too Many Requests | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/documents/{id}/approvals/{approval_id}

Revoke own decision.

Removes the caller's decision, returning them to pending. Assignment is unaffected.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `approval_id` | path | string | Yes | Approval ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |

## GET /v1/documents/{id}/approvers

List assigned approvers.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfApprovalRequestResponse](objects.md#listofapprovalrequestresponse) |  |

## POST /v1/documents/{id}/approvers

Assign an approver.

Assigns a user or service account as an approver. The approver must already have at least viewer access on the document. An approver who loses viewer access when a grant is revoked stops being an approver. The request is for no version: the approver decides on the version that they read.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [ApprovalRequestResponse](objects.md#approvalrequestresponse) |  |

## DELETE /v1/documents/{id}/approvers/{approver_id}

Remove an approver.

Removes the assignment and revokes all of that approver's decisions on the document.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Document ID |
| `approver_id` | path | string | Yes | Approval request ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
