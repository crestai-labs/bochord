# Objects

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

The JSON objects of the requests and the responses.

## AccessRequest

| Field | Type | Description |
| --- | --- | --- |
| `requested_at` | string |  |
| `requester` | [Principal](objects.md#principal) |  |

## AccessResponse

| Field | Type | Description |
| --- | --- | --- |
| `current_role` | [Role](objects.md#role) |  |
| `items` | array of [EffectiveAccessItem](objects.md#effectiveaccessitem) |  |

## AccessSource

| Field | Type | Description |
| --- | --- | --- |
| `grant_id` | string |  |
| `resource_id` | string |  |
| `resource_title` | string |  |
| `resource_type` | string |  |
| `role` | [Role](objects.md#role) |  |

## AdminAction

| Field | Type | Description |
| --- | --- | --- |
| `action` | string | Action is one of the AdminAction\* constants. |
| `actor` | [AdminPerson](objects.md#adminperson) |  |
| `at` | string |  |
| `detail` | string |  |
| `id` | string |  |
| `target_id` | string |  |
| `target_label` | string | TargetLabel names the target when the action was taken: the email of a user, the address of a bot, the name of a project, or the ID of a document. |
| `target_type` | string |  |

## AdminMember

| Field | Type | Description |
| --- | --- | --- |
| `principal` | [AdminPrincipal](objects.md#adminprincipal) |  |
| `role` | [Role](objects.md#role) |  |

## AdminPerson

| Field | Type | Description |
| --- | --- | --- |
| `disabled` | boolean |  |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |

## AdminPrincipal

| Field | Type | Description |
| --- | --- | --- |
| `disabled` | boolean |  |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## AdminProject

| Field | Type | Description |
| --- | --- | --- |
| `documents` | integer |  |
| `everyone` | boolean |  |
| `id` | string |  |
| `last_updated` | string |  |
| `members` | integer | Members counts the owner and each principal of a grant on the project, not anyone; Everyone tells whether anyone has a grant. |
| `owner` | [AdminPrincipal](objects.md#adminprincipal) |  |
| `personal` | boolean |  |
| `title` | string | Title is empty for My project. |

## AdminScript

| Field | Type | Description |
| --- | --- | --- |
| `allowed_at` | string | AllowedAt is empty for a document allowed before the time was kept. |
| `document_id` | string |  |
| `owner` | [AdminPrincipal](objects.md#adminprincipal) |  |
| `project_id` | string | Project holds the document. Its title is empty for My project. |
| `project_personal` | boolean |  |
| `project_title` | string |  |
| `readable` | boolean |  |
| `title` | string |  |

## AdminScriptsResponse

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminScript](objects.md#adminscript) |  |
| `per_document` | boolean | PerDocument is false when the deployment runs the scripts of every document (BOCHORD_RENDER_SCRIPTS=allow). |

## AdminServiceAccount

| Field | Type | Description |
| --- | --- | --- |
| `admin_disabled` | boolean | AdminDisabled marks a bot that an administrator stopped; Disabled without it, one that its owner stopped. |
| `created_at` | string |  |
| `disabled` | boolean |  |
| `id` | string |  |
| `last_used_at` | string |  |
| `name` | string |  |
| `owner` | [AdminPerson](objects.md#adminperson) |  |

## AdminUser

| Field | Type | Description |
| --- | --- | --- |
| `admin` | boolean | Admin marks an administrator of the deployment. |
| `disabled` | boolean |  |
| `disabled_at` | string |  |
| `email` | string |  |
| `first_login_at` | string | FirstLoginAt and LastLoginAt are empty for someone who never signed in, as a person whom a document was shared with before. |
| `id` | string |  |
| `last_login_at` | string |  |
| `name` | string |  |
| `projects` | integer | Projects counts the shared projects that the user owns. |
| `service_accounts` | integer |  |

## AmbiguousPathResponse

| Field | Type | Description |
| --- | --- | --- |
| `candidates` | array of [Folder](objects.md#folder) |  |
| `error` | [ErrorBody](objects.md#errorbody) |  |

## Anchor

| Field | Type | Description |
| --- | --- | --- |
| `dom_path` | string |  |
| `end_offset` | integer |  |
| `point` | [AnchorPoint](objects.md#anchorpoint) | Point pins the comment to a spot in an element instead of to the quoted text. The text fields then hold the start of the element's own text, which finds the element again after the document changes. |
| `prefix` | string |  |
| `quote` | string |  |
| `start_offset` | integer |  |
| `suffix` | string |  |

## AnchorPoint

| Field | Type | Description |
| --- | --- | --- |
| `label` | string |  |
| `page_x` | number |  |
| `page_y` | number |  |
| `path` | string |  |
| `target` | string |  |
| `viewport_w` | number |  |
| `x` | number |  |
| `y` | number |  |

## ApprovalListItem

| Field | Type | Description |
| --- | --- | --- |
| `approver` | [PrincipalResponse](objects.md#principalresponse) |  |
| `comments_open` | integer | CommentsOpen and CommentsTotal count the comment threads this approver started on the document, so a rejection can say "2 open of 3". |
| `comments_total` | integer |  |
| `decided_at` | string |  |
| `decision` | string |  |
| `earlier` | [EarlierDecision](objects.md#earlierdecision) | Earlier is set while the approver is pending on this content: their most recent decision, made on other content of the document. On the current version it lets the UI say "Approved before the latest edits". |
| `id` | string |  |
| `note` | string |  |
| `version_id` | string | VersionID and VersionNumber name the version the approver decided on. It can be older than the listed version when the content is the same, so the UI can say "Approved on v3". |
| `version_number` | integer |  |

## ApprovalRequestResponse

| Field | Type | Description |
| --- | --- | --- |
| `approver` | [PrincipalResponse](objects.md#principalresponse) |  |
| `document_id` | string |  |
| `id` | string |  |
| `requested_by` | [RequestedByJSON](objects.md#requestedbyjson) |  |

## ApprovalResponse

| Field | Type | Description |
| --- | --- | --- |
| `approver` | [PrincipalResponse](objects.md#principalresponse) |  |
| `decided_at` | string |  |
| `decision` | string |  |
| `document_id` | string |  |
| `id` | string |  |
| `note` | string |  |
| `version_id` | string |  |
| `version_number` | integer |  |
| `version_sha256` | string |  |

## ApprovalsListResponse

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [ApprovalListItem](objects.md#approvallistitem) |  |
| `status` | string |  |
| `summary` | [ApprovalSummary](objects.md#approvalsummary) |  |
| `version_id` | string |  |
| `version_number` | integer |  |
| `version_sha256` | string |  |

## ApprovalSummary

| Field | Type | Description |
| --- | --- | --- |
| `approved` | integer |  |
| `pending` | integer |  |
| `rejected` | integer |  |
| `total` | integer |  |

## CLICredential

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `name` | string |  |

## CliExchangePrincipal

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `type` | string |  |

## CliExchangeResponse

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `principal` | [CliExchangePrincipal](objects.md#cliexchangeprincipal) |  |
| `token` | string |  |

## CommentMentionPrincipalRef

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `type` | [CommentMentionPrincipalType](objects.md#commentmentionprincipaltype) |  |

## CommentMentionPrincipalResponse

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `picture_url` | string |  |
| `type` | [CommentMentionPrincipalType](objects.md#commentmentionprincipaltype) |  |

## CommentMentionPrincipalType

Type: string: `user`, `service_account`.

## CommentMentionRequest

| Field | Type | Description |
| --- | --- | --- |
| `length` | integer | Length is the range length in UTF-16 code units. |
| `offset` | integer | Offset is the zero-based start in UTF-16 code units. |
| `principal` | [CommentMentionPrincipalRef](objects.md#commentmentionprincipalref) |  |

## CommentMentionResponse

| Field | Type | Description |
| --- | --- | --- |
| `length` | integer | Length is the range length in UTF-16 code units. |
| `offset` | integer | Offset is the zero-based start in UTF-16 code units. |
| `principal` | [CommentMentionPrincipalResponse](objects.md#commentmentionprincipalresponse) |  |

## CommentPlacementResponse

| Field | Type | Description |
| --- | --- | --- |
| `anchor` | [Anchor](objects.md#anchor) |  |
| `confidence` | number |  |
| `matched_text` | string |  |
| `status` | string: `attached`, `orphaned`, `moved` |  |
| `version_id` | string |  |

## CommentReactionResponse

| Field | Type | Description |
| --- | --- | --- |
| `count` | integer |  |
| `emoji` | string |  |
| `reacted` | boolean |  |
| `reactors` | array of [PrincipalResponse](objects.md#principalresponse) |  |

## CommentResponse

| Field | Type | Description |
| --- | --- | --- |
| `anchor` | [Anchor](objects.md#anchor) |  |
| `author` | [PrincipalResponse](objects.md#principalresponse) |  |
| `body` | string |  |
| `created_at` | string |  |
| `created_on_version_id` | string |  |
| `current_placement` | [CommentPlacementResponse](objects.md#commentplacementresponse) |  |
| `edited` | boolean |  |
| `id` | string |  |
| `mentions` | array of [CommentMentionResponse](objects.md#commentmentionresponse) |  |
| `parent_comment_id` | string |  |
| `reactions` | array of [CommentReactionResponse](objects.md#commentreactionresponse) |  |
| `replies` | array of [CommentResponse](objects.md#commentresponse) |  |
| `resolved_at` | string |  |
| `selected_text` | string |  |
| `status` | string |  |
| `unread` | boolean | Unread is set on a thread with a message by someone else that the reader did not read. |

## ConfigResponse

| Field | Type | Description |
| --- | --- | --- |
| `default_doc_permission` | string |  |
| `everyone_label` | string |  |
| `labels_enabled` | boolean |  |
| `org_name` | string |  |
| `provider_name` | string |  |

## CreateCommentReplyRequest

| Field | Type | Description |
| --- | --- | --- |
| `body` | string |  |
| `mentions` | array of [CommentMentionRequest](objects.md#commentmentionrequest) |  |

## CreateCommentRequest

| Field | Type | Description |
| --- | --- | --- |
| `anchor` | [Anchor](objects.md#anchor) |  |
| `body` | string |  |
| `mentions` | array of [CommentMentionRequest](objects.md#commentmentionrequest) |  |
| `seq` | integer | Seq is the seq of the document that a text anchor is on: the page shows the document at that seq. The anchor then follows the changes after it. With no seq, the anchor is on the live document. |
| `version_id` | string |  |

## CreateDocumentResponse

| Field | Type | Description |
| --- | --- | --- |
| `current_version_id` | string |  |
| `default_grant` | [DefaultGrant](objects.md#defaultgrant) |  |
| `folder_id` | string |  |
| `id` | string |  |
| `permission_warning` | [PermissionWarning](objects.md#permissionwarning) |  |

## CreatedServiceAccountKey

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `token` | string |  |

## CreateGrantResponse

| Field | Type | Description |
| --- | --- | --- |
| `granted_by` | [GrantGrantedBy](objects.md#grantgrantedby) |  |
| `id` | string |  |
| `principal` | [GrantPrincipal](objects.md#grantprincipal) |  |
| `resource` | [GrantResource](objects.md#grantresource) |  |
| `role` | [Role](objects.md#role) |  |

## CreateServiceAccountResponse

| Field | Type | Description |
| --- | --- | --- |
| `disabled` | boolean |  |
| `grants` | array of any |  |
| `id` | string |  |
| `key` | [CreatedServiceAccountKey](objects.md#createdserviceaccountkey) |  |
| `label` | string |  |
| `name` | string |  |
| `owner` | [ServiceAccountOwner](objects.md#serviceaccountowner) |  |

## CreateVersionResponse

| Field | Type | Description |
| --- | --- | --- |
| `base_version_id` | string | BaseVersionID is the version before the new version. |
| `change_summary` | string |  |
| `id` | string |  |
| `number` | integer |  |
| `rebased` | boolean | Rebased is set when the document changed after the base of the upload, so the new version also holds the changes of other writers, and is not the uploaded file. |
| `seq` | integer | Seq is the seq of the new version. |
| `sha256` | string |  |
| `unchanged` | boolean | Unchanged is set when the content is the document as it is. No version was made, and the response names the current version. |

## Cursor

| Field | Type | Description |
| --- | --- | --- |
| `points` | array of [CursorPoint](objects.md#cursorpoint) |  |
| `session` | string |  |
| `version` | string |  |

## CursorPlace

| Field | Type | Description |
| --- | --- | --- |
| `path` | string |  |
| `x` | number |  |
| `y` | number |  |
| `z` | number |  |

## CursorPoint

| Field | Type | Description |
| --- | --- | --- |
| `a` | integer |  |
| `c` | integer |  |
| `e` | string |  |
| `hidden` | boolean |  |
| `m` | string |  |
| `path` | string |  |
| `t` | integer |  |
| `v` | [CursorPlace](objects.md#cursorplace) |  |
| `x` | number |  |
| `y` | number |  |
| `z` | number |  |

## DefaultGrant

| Field | Type | Description |
| --- | --- | --- |
| `grant_id` | string |  |
| `principal` | [DefaultGrantPrincipal](objects.md#defaultgrantprincipal) |  |
| `role` | [Role](objects.md#role) |  |

## DefaultGrantPrincipal

| Field | Type | Description |
| --- | --- | --- |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## DiscoveryAuth

| Field | Type | Description |
| --- | --- | --- |
| `modes` | array of string |  |

## DiscoveryResponse

| Field | Type | Description |
| --- | --- | --- |
| `api_version` | string |  |
| `auth` | [DiscoveryAuth](objects.md#discoveryauth) |  |
| `name` | string |  |

## Document

| Field | Type | Description |
| --- | --- | --- |
| `approval_status` | string | ApprovalStatus and ApprovalSummary are handler-populated (like ParentFolder) and only present when the document has assigned approvers. |
| `approval_summary` | [ApprovalSummary](objects.md#approvalsummary) |  |
| `can_move` | boolean | CanMove is set by GET /v1/documents/{id}: the caller may move it. |
| `current_version_id` | string |  |
| `id` | string |  |
| `labels` | array of string |  |
| `owner` | [Principal](objects.md#principal) |  |
| `parent_folder` | [FolderBreadcrumb](objects.md#folderbreadcrumb) |  |
| `parent_folder_id` | string |  |
| `seq` | integer | Seq is the sequence number of the live document. Lists do not set it. |
| `snippet` | string | Snippet is set in search results when the text matches. U+0002 and U+0003 surround each match. |
| `title` | string |  |
| `updated_at` | string |  |

## DocumentAccessRequest

| Field | Type | Description |
| --- | --- | --- |
| `document_id` | string |  |
| `document_title` | string |  |
| `requested_at` | string |  |
| `requester` | [Principal](objects.md#principal) |  |

## DocumentChanges

| Field | Type | Description |
| --- | --- | --- |
| `authors` | array of [Principal](objects.md#principal) | Authors made those operations. The author of the newest comes first. |
| `ops` | array of array of object | Ops are the operations after the earlier seq, in order. Each one is a list of replacements on the source before it. |
| `seq` | integer |  |
| `sum` | integer | Sum is the CRC-32 (IEEE) of the UTF-8 bytes of the source at Seq. |
| `typed` | boolean | Typed is set when the browser editor made every one of them. |
| `version_id` | string |  |

## DocumentKVChange

| Field | Type | Description |
| --- | --- | --- |
| `deleted` | boolean |  |
| `key` | string |  |
| `operation` | string |  |
| `revision` | integer |  |
| `updated_at` | string |  |
| `updated_by` | [Principal](objects.md#principal) |  |
| `value` | object | Any JSON value. |

## DocumentKVPatchResult

| Field | Type | Description |
| --- | --- | --- |
| `changes` | array of [DocumentKVChange](objects.md#documentkvchange) |  |
| `revision` | integer |  |
| `updated_by` | [Principal](objects.md#principal) |  |

## DocumentKVSnapshot

| Field | Type | Description |
| --- | --- | --- |
| `items` | object | The JSON value of each key. |
| `revision` | integer |  |

## DocumentLinkResponse

| Field | Type | Description |
| --- | --- | --- |
| `url` | string |  |

## DocumentListResponse

| Field | Type | Description |
| --- | --- | --- |
| `has_more` | boolean | HasMore reports that more documents follow this page. |
| `items` | array of [Document](objects.md#document) |  |

## EarlierDecision

| Field | Type | Description |
| --- | --- | --- |
| `decided_at` | string |  |
| `decision` | string |  |

## Edit

| Field | Type | Description |
| --- | --- | --- |
| `new_string` | string |  |
| `old_string` | string |  |
| `replace_all` | boolean |  |

## EditDocumentRequest

| Field | Type | Description |
| --- | --- | --- |
| `change_summary` | string |  |
| `edits` | array of [Edit](objects.md#edit) |  |

## EditDocumentResponse

| Field | Type | Description |
| --- | --- | --- |
| `base_version_id` | string | BaseVersionID is the version before the new version. |
| `change_summary` | string |  |
| `edits_applied` | integer |  |
| `id` | string |  |
| `number` | integer |  |
| `sha256` | string |  |
| `unchanged` | boolean | Unchanged is set when the edits left the document as it is. No version was made, and the response names the current version. |

## EffectiveAccessItem

| Field | Type | Description |
| --- | --- | --- |
| `effective_role` | [Role](objects.md#role) |  |
| `principal` | [Principal](objects.md#principal) |  |
| `sources` | array of [AccessSource](objects.md#accesssource) |  |

## ErrorBody

| Field | Type | Description |
| --- | --- | --- |
| `code` | string |  |
| `details` | any |  |
| `message` | string |  |

## ErrorEnvelope

| Field | Type | Description |
| --- | --- | --- |
| `error` | [ErrorBody](objects.md#errorbody) |  |

## Favorite

| Field | Type | Description |
| --- | --- | --- |
| `resource_id` | string |  |
| `resource_type` | string |  |

## Folder

| Field | Type | Description |
| --- | --- | --- |
| `ancestors` | array of [FolderBreadcrumb](objects.md#folderbreadcrumb) |  |
| `id` | string |  |
| `owner` | [Principal](objects.md#principal) |  |
| `parent_folder_id` | string |  |
| `personal` | boolean | Personal marks My project: the project of one person, which takes no members. |
| `title` | string |  |

## FolderBreadcrumb

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `title` | string |  |

## FolderEntry

| Field | Type | Description |
| --- | --- | --- |
| `document` | [Document](objects.md#document) |  |
| `folder` | [Folder](objects.md#folder) |  |
| `last_active` | string |  |
| `type` | string |  |

## FolderListResponse

| Field | Type | Description |
| --- | --- | --- |
| `folder` | [Folder](objects.md#folder) |  |
| `has_more` | boolean |  |
| `items` | array of [FolderEntry](objects.md#folderentry) |  |

## Grant

| Field | Type | Description |
| --- | --- | --- |
| `document_id` | string |  |
| `granted_by` | [Principal](objects.md#principal) |  |
| `id` | string |  |
| `principal` | [Principal](objects.md#principal) |  |
| `resource_id` | string |  |
| `resource_type` | string |  |
| `role` | [Role](objects.md#role) |  |

## GrantGrantedBy

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |

## GrantInput

| Field | Type | Description |
| --- | --- | --- |
| `address` | string |  |
| `principal` | [GrantPrincipalInput](objects.md#grantprincipalinput) |  |
| `role` | [Role](objects.md#role) |  |

## GrantPrincipal

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## GrantPrincipalInput

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## GrantResource

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `type` | string |  |

## HeadingResponse

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `level` | integer |  |
| `text` | string |  |
| `url` | string |  |

## InboxItem

| Field | Type | Description |
| --- | --- | --- |
| `at` | string |  |
| `body` | string |  |
| `comment_id` | string |  |
| `document_id` | string |  |
| `document_title` | string |  |
| `from` | [Principal](objects.md#principal) | From asked for the approval, or wrote the newest unread message, Body. |
| `kind` | string | Kind is "approval" for a document to approve, or "thread" for a thread with a message to read. |

## ListOfAccessRequest

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AccessRequest](objects.md#accessrequest) |  |

## ListOfAdminAction

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminAction](objects.md#adminaction) |  |

## ListOfAdminMember

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminMember](objects.md#adminmember) |  |

## ListOfAdminProject

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminProject](objects.md#adminproject) |  |

## ListOfAdminServiceAccount

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminServiceAccount](objects.md#adminserviceaccount) |  |

## ListOfAdminUser

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [AdminUser](objects.md#adminuser) |  |

## ListOfApprovalRequestResponse

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [ApprovalRequestResponse](objects.md#approvalrequestresponse) |  |

## ListOfCLICredential

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [CLICredential](objects.md#clicredential) |  |

## ListOfCommentResponse

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [CommentResponse](objects.md#commentresponse) |  |

## ListOfDocument

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [Document](objects.md#document) |  |

## ListOfDocumentAccessRequest

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [DocumentAccessRequest](objects.md#documentaccessrequest) |  |

## ListOfFavorite

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [Favorite](objects.md#favorite) |  |

## ListOfHeadingResponse

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [HeadingResponse](objects.md#headingresponse) |  |

## ListOfInboxItem

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [InboxItem](objects.md#inboxitem) |  |

## ListOfOwnershipTransfer

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [OwnershipTransfer](objects.md#ownershiptransfer) |  |

## ListOfPrincipal

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [Principal](objects.md#principal) |  |

## ListOfProject

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [Project](objects.md#project) |  |

## ListOfServiceAccount

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [ServiceAccount](objects.md#serviceaccount) |  |

## ListOfServiceAccountKey

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [ServiceAccountKey](objects.md#serviceaccountkey) |  |

## ListOfSharedDocument

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [SharedDocument](objects.md#shareddocument) |  |

## ListOfString

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of string |  |

## ListOfVersion

| Field | Type | Description |
| --- | --- | --- |
| `items` | array of [Version](objects.md#version) |  |

## MeResponse

| Field | Type | Description |
| --- | --- | --- |
| `admin` | boolean | Admin marks an administrator of the deployment. |
| `principal` | [PrincipalRef](objects.md#principalref) |  |
| `service_account` | [MeServiceAccount](objects.md#meserviceaccount) |  |
| `user` | [UserResponse](objects.md#userresponse) |  |

## MeServiceAccount

| Field | Type | Description |
| --- | --- | --- |
| `disabled` | boolean |  |
| `id` | string |  |
| `name` | string |  |
| `owner` | [MeServiceOwner](objects.md#meserviceowner) |  |

## MeServiceOwner

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |

## MoveDocResponse

| Field | Type | Description |
| --- | --- | --- |
| `document_id` | string |  |
| `folder_id` | string |  |
| `moved` | boolean |  |
| `permission_warning` | [PermissionWarning](objects.md#permissionwarning) |  |

## OperationRequest

| Field | Type | Description |
| --- | --- | --- |
| `base_seq` | integer | BaseSeq is the seq of the source that the replacements were made on. |
| `client_op_id` | string | ClientOpID names the operation, so that a retry applies nothing and gets the answer of the first attempt. |
| `replacements` | array of [Replacement](objects.md#replacement) |  |
| `summary` | string | Summary, when set, is a line of what History shows for the version. When no operation of a version has one, the server names what a reader sees change. |

## OperationResult

| Field | Type | Description |
| --- | --- | --- |
| `others` | array of array of [Replacement](objects.md#replacement) | Others are the operations that the document had after the base seq, as they apply to the source that the sender made: the state at the base seq with its replacements. The sender applies them in order, and then has the source at Seq. |
| `seq` | integer |  |
| `sum` | integer | Sum is the CRC-32 (IEEE) of the UTF-8 bytes of the source at Seq. |
| `version_id` | string |  |

## OwnershipTransfer

| Field | Type | Description |
| --- | --- | --- |
| `from_user_id` | string |  |
| `id` | string |  |
| `service_account_id` | string |  |
| `status` | string |  |
| `to_user_id` | string |  |

## PatchCommentRequest

| Field | Type | Description |
| --- | --- | --- |
| `anchor` | [Anchor](objects.md#anchor) | Anchor moves a point comment to a new spot. |
| `base_body` | string | BaseBody is the body that an edit started from. When set, and another edit changed the body since, the patch fails with 409 comment_changed. |
| `body` | string |  |
| `mentions` | array of [CommentMentionRequest](objects.md#commentmentionrequest) |  |
| `status` | string |  |

## PermissionWarning

| Field | Type | Description |
| --- | --- | --- |
| `kind` | string |  |
| `message` | string |  |

## Presence

| Field | Type | Description |
| --- | --- | --- |
| `anchor` | [Anchor](objects.md#anchor) |  |
| `left` | boolean |  |
| `picture_url` | string |  |
| `session` | string |  |
| `version` | string |  |

## Principal

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `picture_url` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## PrincipalRef

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## PrincipalResponse

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `picture_url` | string |  |
| `type` | [PrincipalType](objects.md#principaltype) |  |

## PrincipalType

Type: string: `user`, `service_account`, `google_group`, `anyone`.

## Project

| Field | Type | Description |
| --- | --- | --- |
| `documents` | integer |  |
| `everyone` | boolean |  |
| `id` | string |  |
| `last_updated` | string |  |
| `members` | integer |  |
| `owner` | [Principal](objects.md#principal) |  |
| `role` | [Role](objects.md#role) |  |
| `title` | string |  |

## ProjectGrantInput

| Field | Type | Description |
| --- | --- | --- |
| `address` | string |  |
| `principal` | [GrantPrincipalInput](objects.md#grantprincipalinput) |  |
| `role` | [Role](objects.md#role) |  |

## RenderTokenResponse

| Field | Type | Description |
| --- | --- | --- |
| `seq` | integer | Seq is the seq of the source that the URL renders. |
| `token` | string |  |
| `url` | string |  |

## Replacement

| Field | Type | Description |
| --- | --- | --- |
| `end` | integer |  |
| `new_html` | string |  |
| `old_html` | string |  |
| `start` | integer |  |

## RequestedByJSON

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |

## RestoreVersionRequest

| Field | Type | Description |
| --- | --- | --- |
| `change_summary` | string |  |

## Role

Type: string: ``, `viewer`, `commenter`, `editor`, `admin`, `owner`.

## ServiceAccount

| Field | Type | Description |
| --- | --- | --- |
| `admin_disabled` | boolean | AdminDisabled marks a bot that an administrator stopped. Only an administrator starts it again. |
| `disabled` | boolean |  |
| `id` | string |  |
| `name` | string |  |
| `owner` | [Principal](objects.md#principal) |  |

## ServiceAccountKey

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `name` | string |  |

## ServiceAccountOwner

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |

## SharedDocument

| Field | Type | Description |
| --- | --- | --- |
| `approval_status` | string | ApprovalStatus and ApprovalSummary are handler-populated (like ParentFolder) and only present when the document has assigned approvers. |
| `approval_summary` | [ApprovalSummary](objects.md#approvalsummary) |  |
| `can_move` | boolean | CanMove is set by GET /v1/documents/{id}: the caller may move it. |
| `current_version_id` | string |  |
| `id` | string |  |
| `labels` | array of string |  |
| `owner` | [Principal](objects.md#principal) |  |
| `parent_folder` | [FolderBreadcrumb](objects.md#folderbreadcrumb) |  |
| `parent_folder_id` | string |  |
| `seq` | integer | Seq is the sequence number of the live document. Lists do not set it. |
| `shared_at` | string |  |
| `shared_by` | [Principal](objects.md#principal) |  |
| `snippet` | string | Snippet is set in search results when the text matches. U+0002 and U+0003 surround each match. |
| `title` | string |  |
| `updated_at` | string |  |

## UpdateFolderResponse

| Field | Type | Description |
| --- | --- | --- |
| `id` | string |  |
| `owner` | [Principal](objects.md#principal) |  |
| `parent_folder_id` | string |  |
| `permission_warning` | [PermissionWarning](objects.md#permissionwarning) |  |
| `title` | string |  |

## UserResponse

| Field | Type | Description |
| --- | --- | --- |
| `email` | string |  |
| `id` | string |  |
| `name` | string |  |
| `picture_url` | string |  |

## Version

| Field | Type | Description |
| --- | --- | --- |
| `authors` | array of [Principal](objects.md#principal) | Authors are the creator of the version and the people whose operations it holds. |
| `change_summary` | string |  |
| `created_at` | string |  |
| `created_by` | [Principal](objects.md#principal) |  |
| `document_id` | string |  |
| `edited_at` | string | EditedAt is the time of the last operation of the version, or CreatedAt when the log holds none. |
| `id` | string |  |
| `number` | integer |  |
| `open` | boolean | Open is set while people type in the version. Its content is then the live document, and it has no SHA256 until it is sealed. |
| `sha256` | string |  |
