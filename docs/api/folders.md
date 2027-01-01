# Folders

<!-- Generated from the API definition by `make api-reference`. Do not edit. -->

## GET /v1/folders

List or search folders.

With no parameters, lists the folders and documents at the root of the caller. With folder_id or path, lists the contents of that folder. With q or min_role, searches the folders that the caller can see by title, at most 25: min_role keeps only the folders on which the caller has at least that role, and min_role with no q lists every such folder, for a picker such as the move dialog.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `folder_id` | query | string | No | Folder ID to list |
| `path` | query | string | No | Folder path to list, such as /A/B |
| `q` | query | string | No | Words of a folder title |
| `min_role` | query | string: `viewer`, `commenter`, `editor`, `admin`, `owner` | No | Least role of the caller on each folder of a search |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [FolderListResponse](objects.md#folderlistresponse) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [AmbiguousPathResponse](objects.md#ambiguouspathresponse) | ambiguous_path: more than one folder has a name of the path |

## POST /v1/folders

Create a folder or a project.

Without parent_folder_id, makes a project (a folder at the top). In a folder, the caller needs the editor role on it. The caller owns the new folder.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `body` | body | object | Yes | The title, and the folder to make it in |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `parent_folder_id` | string |  |
| `title` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 201 Created | [Folder](objects.md#folder) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/folders/{id}

Get a folder.

Gives the folder with the folders above it that the caller can see.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Folder](objects.md#folder) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## PATCH /v1/folders/{id}

Rename or move a folder.

An admin of a project renames it. The owner of a folder below a project, or an admin of the project, renames or moves it; a move needs the editor role on the destination, and a move to another project also needs the admin role on the project that the folder leaves. A project does not move into a folder, and a folder does not move to the top.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `body` | body | object | Yes | The new title, the new parent, or both |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `parent_folder_id` | string |  |
| `title` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [UpdateFolderResponse](objects.md#updatefolderresponse) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/folders/{id}

Delete a folder.

An admin deletes a project that holds no documents, with its folders. The owner of a folder below a project, or an admin of the project, deletes the folder; its documents, and the folders of others in it, move to the folder above.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 204 No Content |  |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) | folder_not_empty: the project holds documents |

## GET /v1/folders/{id}/documents

List the documents of a folder.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfDocument](objects.md#listofdocument) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/folders/{id}/documents

Move a document into a folder.

The caller needs the editor role on the document and on the folder. The caller also needs the editor role on the folder that the document leaves, unless the caller owns the document. permission_warning is set when the folder gives access to more people than the document had.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `body` | body | object | Yes | The document to move |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `document_id` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [MoveDocResponse](objects.md#movedocresponse) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## DELETE /v1/folders/{id}/documents/{doc_id}

Move a document out of a folder to the root.

Refused: a document lives in a project. Move it to another folder with POST /v1/folders/{id}/documents.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID |
| `doc_id` | path | string | Yes | Document ID |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |

## POST /v1/folders/{id}/owner

Transfer a project.

Makes a person who has signed in the owner of a project. Only the owner of the project, a person or a bot, does it. The one who was the owner stays as an editor, and the change is recorded. The folders and documents in the project keep their owners: the admins of the project manage them.

Parameters:

| Name | In | Type | Required | Description |
| --- | --- | --- | --- | --- |
| `id` | path | string | Yes | Folder ID of the project |
| `body` | body | object | Yes | The email of the new owner |

Fields of the body:

| Field | Type | Description |
| --- | --- | --- |
| `address` | string |  |

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Folder](objects.md#folder) |  |
| 400 Bad Request | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 403 Forbidden | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
| 409 Conflict | [ErrorEnvelope](objects.md#errorenvelope) |  |

## GET /v1/projects

List projects.

Lists the projects (folders at the top) that the caller can open, each with the role of the caller, the number of members (the owner and each person or bot of a grant), whether everyone has access, the number of documents in it at any depth, and the time of the last change.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [ListOfProject](objects.md#listofproject) |  |

## GET /v1/projects/personal

Get My project.

My project of the caller: the project of one person, which takes no members. A document in it is shared alone. It is made the first time that it is asked for. A bot has none.

Responses:

| Status | Body | Description |
| --- | --- | --- |
| 200 OK | [Folder](objects.md#folder) |  |
| 404 Not Found | [ErrorEnvelope](objects.md#errorenvelope) |  |
