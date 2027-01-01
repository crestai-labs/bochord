package server

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

func (h handlers) needFolderRole(c *gin.Context, id string, need repo.Role) bool {
	_, ok := h.needFolderChain(c, id, need)
	return ok
}

// needFolderChain makes sure the caller has at least need on the folder and
// returns the folder's access chain. A folder that does not exist is a 404,
// like a document that does not exist.
func (h handlers) needFolderChain(c *gin.Context, id string, need repo.Role) ([]repo.FolderAccess, bool) {
	chain, err := h.deps.repository.FolderAccessChain(c.Request.Context(), *current(c), id)
	switch {
	case errors.Is(err, repo.ErrNotFound):
		notFound(c)
		return nil, false
	case err != nil:
		// A lookup failure is a server fault, not a permission verdict.
		internalErr(c, err)
		return nil, false
	}
	if !atLeast(chain[len(chain)-1].Role, need) {
		// My project of another person, and what is in it, does not exist
		// for the caller.
		if chain[0].Personal && chain[len(chain)-1].Role == repo.RoleNone {
			notFound(c)
			return nil, false
		}
		forbidden(c, string(need)+" role required")
		return nil, false
	}
	return chain, true
}

// isPersonal reports whether the folder at the end of chain is in My project.
func isPersonal(chain []repo.FolderAccess) bool { return chain[0].Personal }

// refusePersonalMembers refuses a grant in My project, which shows its owner
// only. A document in it is shared alone.
func refusePersonalMembers(c *gin.Context, chain []repo.FolderAccess) bool {
	if !isPersonal(chain) {
		return false
	}
	c.JSON(http.StatusForbidden, errorResponse("personal_project", "My project takes no members. Share a document in it instead.", personalReason("no_members")))
	return true
}

// needProjectAdmin makes sure the caller is an admin of the project that
// holds the folder: the folder at the top of its chain. The owner of the
// project is an admin. It returns the folder's access chain.
func (h handlers) needProjectAdmin(c *gin.Context, id string) ([]repo.FolderAccess, bool) {
	chain, ok := h.needFolderChain(c, id, repo.RoleViewer)
	if !ok {
		return nil, false
	}
	if !atLeast(chain[0].Role, repo.RoleAdmin) {
		forbidden(c, "admin role on the project required")
		return nil, false
	}
	return chain, true
}

// ownerOrProjectAdmin reports whether the caller owns the folder at the end of
// chain or is an admin of its project: an admin manages what is in the
// project as its owner would.
func ownerOrProjectAdmin(chain []repo.FolderAccess) bool {
	return atLeast(chain[len(chain)-1].Role, repo.RoleOwner) || atLeast(chain[0].Role, repo.RoleAdmin)
}

// isProject reports whether the folder at the end of chain is a project: a
// folder at the top, with no parent.
func isProject(chain []repo.FolderAccess) bool { return len(chain) == 1 }

// needDocMove makes sure the caller can move a document to folder to ("" is
// the root). The caller needs editor on the document. Like Google Drive's
// canRemoveChildren, the caller also needs editor on the folder that the
// document leaves, because the move removes the access that folder gives.
// The owner skips that check, so no one can trap a document away from them.
func (h handlers) needDocMove(c *gin.Context, docID, to string) bool {
	doc, err := h.deps.repository.GetDocument(c.Request.Context(), docID)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return false
		}
		internalErr(c, err)
		return false
	}
	role, err := h.deps.repository.RoleForDocument(c.Request.Context(), *current(c), docID)
	if err != nil {
		internalErr(c, err)
		return false
	}
	if doc.ParentFolderID == to && atLeast(role, repo.RoleEditor) {
		return true
	}
	canMove, err := h.canMoveDoc(c, doc, role)
	switch {
	case err != nil:
		internalErr(c, err)
	case !canMove:
		forbidden(c, "editor role on the document and on its folder is required")
	}
	return err == nil && canMove
}

// canMoveDoc reports whether the caller, with role on doc, may take doc out
// of its folder: see needDocMove.
func (h handlers) canMoveDoc(c *gin.Context, doc repo.Document, role repo.Role) (bool, error) {
	switch {
	case !atLeast(role, repo.RoleEditor):
		return false, nil
	case role == repo.RoleOwner || doc.ParentFolderID == "":
		return true, nil
	}
	folderRole, err := h.deps.repository.RoleForFolder(c.Request.Context(), *current(c), doc.ParentFolderID)
	return atLeast(folderRole, repo.RoleEditor), err
}

// folderListResponse is the payload of GET /v1/folders.
type folderListResponse struct {
	Folder  *repo.Folder       `json:"folder"`
	Items   []repo.FolderEntry `json:"items"`
	HasMore bool               `json:"has_more"`
}

// permissionWarning flags a move that may broaden who can see the moved
// resource.
type permissionWarning struct {
	Kind    string `json:"kind"`
	Message string `json:"message"`
}

func mayBroadenAccessWarning(message string) *permissionWarning {
	return &permissionWarning{Kind: "may_broaden_access", Message: message}
}

const folderDocumentWarningMessage = "Others have access to this folder — everyone with access may see this document."

// folderDocumentWarning warns that the people who can see the folder can see
// a document of owner that was put in it. The warning is not essential, so a
// failed lookup gives no warning.
func (h handlers) folderDocumentWarning(c *gin.Context, folderID string, owner auth.Principal) *permissionWarning {
	if folderID == "" {
		return nil
	}
	if mayBroaden, err := h.deps.repository.FolderMayBroadenAccess(c.Request.Context(), folderID, owner); err != nil || !mayBroaden {
		return nil
	}
	return mayBroadenAccessWarning(folderDocumentWarningMessage)
}

// updateFolderResponse is the payload of PATCH /v1/folders/{id}.
type updateFolderResponse struct {
	ID                string             `json:"id"`
	Title             string             `json:"title"`
	Owner             auth.Principal     `json:"owner"`
	ParentFolderID    string             `json:"parent_folder_id"`
	PermissionWarning *permissionWarning `json:"permission_warning,omitempty"`
}

// moveDocResponse is the payload of POST /v1/folders/{id}/documents.
type moveDocResponse struct {
	DocumentID        string             `json:"document_id"`
	FolderID          string             `json:"folder_id"`
	Moved             bool               `json:"moved"`
	PermissionWarning *permissionWarning `json:"permission_warning,omitempty"`
}

// ambiguousPathResponse reports a folder path that matches several folders.
type ambiguousPathResponse struct {
	Error      errorBody     `json:"error"`
	Candidates []repo.Folder `json:"candidates"`
}

// CreateFolder godoc
// @Summary Create a folder or a project
// @Description Without parent_folder_id, makes a project (a folder at the top). In a folder, the caller needs the editor role on it. The caller owns the new folder.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param body body object{title=string,parent_folder_id=string} true "The title, and the folder to make it in"
// @Success 201 {object} repo.Folder
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Failure 409 {object} errorEnvelope
// @Router /v1/folders [post]
func (h handlers) createFolder(c *gin.Context) {
	var in struct {
		Title          string `json:"title"`
		ParentFolderID string `json:"parent_folder_id"`
	}
	if !requireJSON(c) {
		return
	}
	if c.ShouldBindJSON(&in) != nil || in.Title == "" {
		badRequest(c, "invalid folder")
		return
	}
	if in.ParentFolderID != "" && !h.needFolderRole(c, in.ParentFolderID, repo.RoleEditor) {
		return
	}
	f, err := h.deps.repository.CreateFolder(c.Request.Context(), *current(c), in.Title, in.ParentFolderID)
	if err != nil {
		if errors.Is(err, repo.ErrConflict) {
			c.JSON(http.StatusConflict, errorResponse("folder_name_taken", "A folder named \""+in.Title+"\" already exists here.", nil))
			return
		}
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, f)
}

// listFolders godoc
// @Summary List or search folders
// @Description With no parameters, lists the folders and documents at the root of the caller. With folder_id or path, lists the contents of that folder. With q or min_role, searches the folders that the caller can see by title, at most 25: min_role keeps only the folders on which the caller has at least that role, and min_role with no q lists every such folder, for a picker such as the move dialog.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param folder_id query string false "Folder ID to list"
// @Param path query string false "Folder path to list, such as /A/B"
// @Param q query string false "Words of a folder title"
// @Param min_role query string false "Least role of the caller on each folder of a search" Enums(viewer, commenter, editor, admin, owner)
// @Success 200 {object} folderListResponse
// @Failure 404 {object} errorEnvelope
// @Failure 409 {object} ambiguousPathResponse "ambiguous_path: more than one folder has a name of the path"
// @Router /v1/folders [get]
func (h handlers) listFolders(c *gin.Context) {
	// A search with min_role and no q lists every folder with that role, for
	// a picker such as the move dialog.
	if q, minRole := c.Query("q"), repo.Role(c.Query("min_role")); q != "" || minRole != "" {
		h.searchFolders(c, q, minRole)
		return
	}
	folderID := c.Query("folder_id")
	if folderID != "" {
		if !h.needFolderRole(c, folderID, repo.RoleViewer) {
			return
		}
	}
	items, has, folder, err := h.deps.repository.ListFolder(c.Request.Context(), *current(c), folderID, c.Query("path"))
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		var ambErr *repo.AmbiguousPathError
		if errors.As(err, &ambErr) {
			c.JSON(http.StatusConflict, ambiguousPathResponse{
				Error: errorBody{
					Code:    "ambiguous_path",
					Message: "Multiple folders named \"" + ambErr.Segment + "\" found. Use --folder-id to specify.",
				},
				Candidates: ambErr.Candidates,
			})
			return
		}
		internalErr(c, err)
		return
	}
	if folder != nil && folderID == "" {
		if !h.needFolderRole(c, folder.ID, repo.RoleViewer) {
			return
		}
	}
	c.JSON(http.StatusOK, folderListResponse{Folder: folder, Items: items, HasMore: has})
}
func (h handlers) searchFolders(c *gin.Context, q string, minRole repo.Role) {
	if minRole != "" && !minRole.Known() {
		badRequest(c, "invalid min_role")
		return
	}
	folders, err := h.deps.repository.SearchFoldersByTitle(c.Request.Context(), *current(c), q, minRole, 25)
	if err != nil {
		internalErr(c, err)
		return
	}
	items := make([]repo.FolderEntry, 0, len(folders))
	for i := range folders {
		items = append(items, repo.FolderEntry{Type: "folder", Folder: &folders[i]})
	}
	c.JSON(http.StatusOK, folderListResponse{Items: items, HasMore: len(folders) >= 25})
}

// GetFolder godoc
// @Summary Get a folder
// @Description Gives the folder with the folders above it that the caller can see.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Success 200 {object} repo.Folder
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id} [get]
func (h handlers) getFolder(c *gin.Context) {
	p := current(c)
	// One query resolves the caller's role on the folder and on every
	// ancestor, replacing a per-ancestor role lookup.
	chain, ok := h.needFolderChain(c, c.Param("id"), repo.RoleViewer)
	if !ok {
		return
	}
	f, err := h.deps.repository.GetFolder(c.Request.Context(), c.Param("id"))
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	if p.Type != f.Owner.Type || p.ID != f.Owner.ID {
		_ = h.deps.repository.RecordFolderOpened(c.Request.Context(), f.ID, *p)
	}
	f.Ancestors = repo.VisibleAncestors(chain)
	c.JSON(http.StatusOK, f)
}

// patchFolder godoc
// @Summary Rename or move a folder
// @Description An admin of a project renames it. The owner of a folder below a project, or an admin of the project, renames or moves it; a move needs the editor role on the destination, and a move to another project also needs the admin role on the project that the folder leaves. A project does not move into a folder, and a folder does not move to the top.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param body body object{title=string,parent_folder_id=string} true "The new title, the new parent, or both"
// @Success 200 {object} updateFolderResponse
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id} [patch]
func (h handlers) patchFolder(c *gin.Context) {
	chain, ok := h.needFolderChain(c, c.Param("id"), repo.RoleViewer)
	if !ok {
		return
	}
	// Use json.RawMessage to distinguish absent field from explicit null.
	var raw struct {
		Title          string          `json:"title"`
		ParentFolderID json.RawMessage `json:"parent_folder_id"`
	}
	if !requireJSON(c) {
		return
	}
	if c.ShouldBindJSON(&raw) != nil {
		badRequest(c, "invalid folder")
		return
	}
	parentPtr, err := folderParentUpdate(raw.ParentFolderID)
	if err != nil {
		badRequest(c, "invalid parent_folder_id")
		return
	}
	project := isProject(chain)
	if project && parentPtr != nil && *parentPtr == "" {
		parentPtr = nil // a project stays at the top
	}
	if !h.canChangeFolder(c, chain, parentPtr) {
		return
	}
	f, err := h.deps.repository.UpdateFolder(c.Request.Context(), c.Param("id"), raw.Title, parentPtr)
	if err != nil {
		respondFolderUpdateError(c, err)
		return
	}
	if parentPtr != nil {
		h.folderAccessChanged(c)
	}
	out := updateFolderResponse{ID: f.ID, Title: f.Title, Owner: f.Owner, ParentFolderID: f.ParentFolderID}
	if parentPtr != nil && *parentPtr != "" {
		// The warning is advisory; a failed grant lookup must not fail the move.
		if mayBroaden, err := h.deps.repository.FolderMayBroadenAccess(c.Request.Context(), *parentPtr, f.Owner); err == nil && mayBroaden {
			out.PermissionWarning = mayBroadenAccessWarning("Others have access to the destination folder — contents of the moved folder may become visible to them.")
		}
	}
	c.JSON(http.StatusOK, out)
}

// canChangeFolder makes sure the caller may rename the folder at the end of
// chain and, when parent is not nil, move it there: see patchFolder.
func (h handlers) canChangeFolder(c *gin.Context, chain []repo.FolderAccess, parent *string) bool {
	if isProject(chain) {
		return canChangeProject(c, chain, parent)
	}
	if !ownerOrProjectAdmin(chain) {
		forbidden(c, "owner role required")
		return false
	}
	switch {
	case parent == nil:
		return true
	case *parent == "":
		refuse(c, http.StatusBadRequest, "folder_to_top", "A folder can't be moved to the top. Create a project instead.")
		return false
	}
	dest, ok := h.needFolderChain(c, *parent, repo.RoleEditor)
	if !ok {
		return false
	}
	switch {
	case dest[0].ID == chain[0].ID:
		return true
	// A folder does not take what it holds between My project and a shared
	// project: a document moves one at a time.
	case isPersonal(chain) || isPersonal(dest):
		refuse(c, http.StatusBadRequest, "folder_leaves_personal", "A folder does not move between My project and a shared project. Move its documents instead.")
	// A folder that leaves its project takes the access of that project away
	// from what it holds, so the admins of the project decide.
	case !atLeast(chain[0].Role, repo.RoleAdmin):
		forbidden(c, "admin role on the project that the folder leaves is required")
	default:
		return true
	}
	return false
}

// canChangeProject makes sure the caller may rename the project at the end
// of chain. An admin renames a project, but not My project, and a project
// does not move.
func canChangeProject(c *gin.Context, chain []repo.FolderAccess, parent *string) bool {
	switch {
	case isPersonal(chain):
		c.JSON(http.StatusBadRequest, errorResponse("personal_project", "My project keeps its name.", personalReason("keeps_name")))
	case !atLeast(chain[0].Role, repo.RoleAdmin):
		forbidden(c, "admin role on the project required")
	case parent != nil:
		refuse(c, http.StatusBadRequest, "project_into_folder", "A project can't be moved into a folder.")
	default:
		return true
	}
	return false
}

func folderParentUpdate(raw json.RawMessage) (*string, error) {
	if raw == nil {
		return nil, nil
	}
	if string(raw) == "null" {
		empty := ""
		return &empty, nil
	}
	var parentID string
	if err := json.Unmarshal(raw, &parentID); err != nil {
		return nil, err
	}
	return &parentID, nil
}

func respondFolderUpdateError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, repo.ErrConflict):
		refuse(c, http.StatusConflict, "folder_name_taken", "A folder with that name already exists in the destination.")
	case errors.Is(err, repo.ErrNotFound):
		notFound(c)
	default:
		internalErr(c, err)
	}
}

// deleteFolder godoc
// @Summary Delete a folder
// @Description An admin deletes a project that holds no documents, with its folders. The owner of a folder below a project, or an admin of the project, deletes the folder; its documents, and the folders of others in it, move to the folder above.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Success 204
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Failure 409 {object} errorEnvelope "folder_not_empty: the project holds documents"
// @Router /v1/folders/{id} [delete]
func (h handlers) deleteFolder(c *gin.Context) {
	chain, ok := h.needFolderChain(c, c.Param("id"), repo.RoleViewer)
	if !ok {
		return
	}
	if isProject(chain) && isPersonal(chain) {
		c.JSON(http.StatusForbidden, errorResponse("personal_project", "My project can't be deleted.", personalReason("no_delete")))
		return
	}
	if !ownerOrProjectAdmin(chain) {
		if isProject(chain) {
			forbidden(c, "admin role on the project required")
		} else {
			forbidden(c, "owner role required")
		}
		return
	}
	// An admin deletes the folder as its owner would.
	f, err := h.deps.repository.GetFolder(c.Request.Context(), c.Param("id"))
	if err != nil {
		respondFolderUpdateError(c, err)
		return
	}
	by := f.Owner
	if err := h.deps.repository.DeleteFolder(c.Request.Context(), c.Param("id"), by); err != nil {
		switch {
		case errors.Is(err, repo.ErrFolderNotEmpty):
			c.JSON(http.StatusConflict, errorResponse("folder_not_empty", "This project has documents. Move or delete them first.", nil))
		case errors.Is(err, repo.ErrForbidden):
			forbidden(c, "owner role required")
		case errors.Is(err, repo.ErrNotFound):
			notFound(c)
		default:
			internalErr(c, err)
		}
		return
	}
	h.folderAccessChanged(c)
	c.Status(http.StatusNoContent)
}

// listProjects godoc
// @Summary List projects
// @Description Lists the projects (folders at the top) that the caller can open, each with the role of the caller, the number of members (the owner and each person or bot of a grant), whether everyone has access, the number of documents in it at any depth, and the time of the last change.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.Project]
// @Router /v1/projects [get]
func (h handlers) listProjects(c *gin.Context) {
	projects, err := h.deps.repository.ListProjects(c.Request.Context(), *current(c))
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.Project]{Items: projects})
}

// personalProject godoc
// @Summary Get My project
// @Description My project of the caller: the project of one person, which takes no members. A document in it is shared alone. It is made the first time that it is asked for. A bot has none.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} repo.Folder
// @Failure 404 {object} errorEnvelope
// @Router /v1/projects/personal [get]
func (h handlers) personalProject(c *gin.Context) {
	p := current(c)
	if p.Type != auth.PrincipalUser {
		refuse(c, http.StatusNotFound, "bot_no_personal", "A bot has no My project. It writes to the projects that it is a member of.")
		return
	}
	f, err := h.deps.repository.PersonalProject(c.Request.Context(), *p)
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, f)
}

// TransferProject godoc
// @Summary Transfer a project
// @Description Makes a person who has signed in the owner of a project. Only the owner of the project, a person or a bot, does it. The one who was the owner stays as an editor, and the change is recorded. The folders and documents in the project keep their owners: the admins of the project manage them.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID of the project"
// @Param body body object{address=string} true "The email of the new owner"
// @Success 200 {object} repo.Folder
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Failure 409 {object} errorEnvelope
// @Router /v1/folders/{id}/owner [post]
func (h handlers) transferProject(c *gin.Context) {
	chain, ok := h.needFolderChain(c, c.Param("id"), repo.RoleViewer)
	if !ok {
		return
	}
	if !isProject(chain) {
		refuse(c, http.StatusBadRequest, "not_a_project", "Only a project has an owner to transfer.")
		return
	}
	if isPersonal(chain) {
		c.JSON(http.StatusForbidden, errorResponse("personal_project", "My project stays with its owner.", personalReason("keeps_owner")))
		return
	}
	if !atLeast(chain[0].Role, repo.RoleOwner) {
		forbidden(c, "owner role required")
		return
	}
	var in struct {
		Address string `json:"address"`
	}
	if !requireJSON(c) {
		return
	}
	if c.ShouldBindJSON(&in) != nil || in.Address == "" {
		badRequest(c, "address required")
		return
	}
	target, err := h.projectOwnerAt(c, in.Address)
	if errors.Is(err, errNotAPerson) {
		refuse(c, http.StatusBadRequest, "owner_not_person", "A project goes to a person, not to a bot.")
		return
	}
	if err != nil {
		respondGrantPrincipalError(c, err)
		return
	}
	from := *current(c)
	if target.Type == from.Type && target.ID == from.ID {
		refuse(c, http.StatusBadRequest, "already_owner", "You own this project already.")
		return
	}
	f, err := h.deps.repository.TransferProject(c.Request.Context(), c.Param("id"), from, target, from)
	switch {
	case errors.Is(err, repo.ErrConflict):
		refuse(c, http.StatusConflict, "project_name_taken", "They own a project of the same name already.")
		return
	case errors.Is(err, repo.ErrForbidden):
		forbidden(c, "owner role required")
		return
	case err != nil:
		respondFolderUpdateError(c, err)
		return
	}
	h.folderAccessChanged(c)
	c.JSON(http.StatusOK, f)
}

var errNotAPerson = errors.New("not a person")

// projectOwnerAt is the person who has signed in with the email address, who
// may own a project.
func (h handlers) projectOwnerAt(c *gin.Context, address string) (auth.Principal, error) {
	target, err := grantPrincipalFromAddress(address)
	if err != nil {
		return auth.Principal{}, err
	}
	if target.Type != auth.PrincipalUser {
		return auth.Principal{}, errNotAPerson
	}
	return resolveStoredGrantPrincipal(c.Request.Context(), h.deps.repository, target)
}

// accessResponse is the payload of GET /v1/{documents,folders}/{id}/access.
// current_role describes the CALLER: the share sheet gates its controls on it
// (canManageSharing(current_role)), so a response without it renders sharing
// read-only for every non-owner regardless of their actual role.
type accessResponse struct {
	Items       []repo.EffectiveAccessItem `json:"items"`
	CurrentRole repo.Role                  `json:"current_role"`
}

// FolderAccess godoc
// @Summary List who has access to a folder
// @Description Each principal with its highest role, and the grants that the role comes from. current_role is the role of the caller.
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Success 200 {object} accessResponse
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/access [get]
func (h handlers) folderAccess(c *gin.Context) {
	chain, ok := h.needFolderChain(c, c.Param("id"), repo.RoleViewer)
	if !ok {
		return
	}
	items, err := h.deps.repository.ListEffectiveAccess(c.Request.Context(), "folder", c.Param("id"))
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, accessResponse{Items: items, CurrentRole: chain[len(chain)-1].Role})
}

// DocumentAccess godoc
// @Summary List who has access to a document
// @Description Each principal with its highest role, and the grants that the role comes from. current_role is the role of the caller.
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Success 200 {object} accessResponse
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/documents/{id}/access [get]
func (h handlers) documentAccess(c *gin.Context) {
	if !h.needDocRole(c, c.Param("id"), repo.RoleViewer) {
		return
	}
	role, err := h.deps.repository.RoleForDocument(c.Request.Context(), *current(c), c.Param("id"))
	if err != nil {
		internalErr(c, err)
		return
	}
	items, err := h.deps.repository.ListEffectiveAccess(c.Request.Context(), "document", c.Param("id"))
	if err != nil {
		internalErr(c, err)
		return
	}
	if err := h.hideUnseenFolderSources(c, items); err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, accessResponse{Items: items, CurrentRole: role})
}

// hideUnseenFolderSources removes the title and the ID of each folder that
// gives access to a document when the caller cannot view that folder: a
// document shared alone tells nothing of the folders around it.
func (h handlers) hideUnseenFolderSources(c *gin.Context, items []repo.EffectiveAccessItem) error {
	seen := map[string]bool{}
	for i := range items {
		for j := range items[i].Sources {
			src := &items[i].Sources[j]
			if src.ResourceType != "folder" {
				continue
			}
			if _, ok := seen[src.ResourceID]; !ok {
				role, err := h.deps.repository.RoleForFolder(c.Request.Context(), *current(c), src.ResourceID)
				if err != nil {
					return err
				}
				seen[src.ResourceID] = atLeast(role, repo.RoleViewer)
			}
			if !seen[src.ResourceID] {
				src.ResourceID, src.ResourceTitle = "", ""
			}
		}
	}
	return nil
}

// ListFolderDocs godoc
// @Summary List the documents of a folder
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Success 200 {object} listResponse[repo.Document]
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/documents [get]
func (h handlers) listFolderDocs(c *gin.Context) {
	if !h.needFolderRole(c, c.Param("id"), repo.RoleViewer) {
		return
	}
	docs, err := h.deps.repository.ListFolderDocuments(c.Request.Context(), *current(c), c.Param("id"))
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.Document]{Items: docs})
}

// moveDocToFolder godoc
// @Summary Move a document into a folder
// @Description The caller needs the editor role on the document and on the folder. The caller also needs the editor role on the folder that the document leaves, unless the caller owns the document. permission_warning is set when the folder gives access to more people than the document had.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param body body object{document_id=string} true "The document to move"
// @Success 200 {object} moveDocResponse
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/documents [post]
func (h handlers) moveDocToFolder(c *gin.Context) {
	folderID := c.Param("id")
	if !h.needFolderRole(c, folderID, repo.RoleEditor) {
		return
	}
	var in struct {
		DocumentID string `json:"document_id"`
	}
	if !requireJSON(c) {
		return
	}
	if c.ShouldBindJSON(&in) != nil || in.DocumentID == "" {
		badRequest(c, "invalid document")
		return
	}
	if !h.needDocMove(c, in.DocumentID, folderID) {
		return
	}
	mayBroaden, err := h.deps.repository.MoveDocumentToFolder(c.Request.Context(), *current(c), folderID, in.DocumentID)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	h.accessChanged(c, in.DocumentID)
	out := moveDocResponse{DocumentID: in.DocumentID, FolderID: folderID, Moved: true}
	if mayBroaden {
		out.PermissionWarning = mayBroadenAccessWarning(folderDocumentWarningMessage)
	}
	c.JSON(http.StatusOK, out)
}

// errDocumentNeedsFolder refuses a document outside the projects.
const errDocumentNeedsFolder = "A document lives in a project. Give folder_id: a project or a folder in one."

// moveDocToRoot godoc
// @Summary Move a document out of a folder to the root
// @Description Refused: a document lives in a project. Move it to another folder with POST /v1/folders/{id}/documents.
// @Tags folders
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param doc_id path string true "Document ID"
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/documents/{doc_id} [delete]
func (h handlers) moveDocToRoot(c *gin.Context) {
	if !h.needDocRole(c, c.Param("doc_id"), repo.RoleViewer) {
		return
	}
	refuse(c, http.StatusBadRequest, "document_in_project", "A document stays in a project. Move it to another folder instead.")
}

// CreateFolderGrant godoc
// @Summary Create folder grant
// @Description Adds a member to a project. The caller needs the admin role on the project. A folder below a project takes no grants: share the project. Admin is for a person or a bot, not for everyone.
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param grant body projectGrantInput true "Grant target and role"
// @Success 201 {object} repo.Grant
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 429 {object} errorEnvelope
// @Router /v1/folders/{id}/grants [post]
func (h handlers) createFolderGrant(c *gin.Context) {
	chain, ok := h.needProjectAdmin(c, c.Param("id"))
	if !ok || refusePersonalMembers(c, chain) {
		return
	}
	if !isProject(chain) {
		refuse(c, http.StatusBadRequest, "folder_no_grants", "A folder in a project takes no grants of its own. Share the project instead.")
		return
	}
	var in projectGrantInput
	if !requireJSON(c) {
		return
	}
	if err := c.ShouldBindJSON(&in); err != nil || !validProjectGrantRole(in.Role) {
		badRequest(c, "invalid grant")
		return
	}
	principal := auth.Principal{Type: in.Principal.Type, ID: in.Principal.ID, Email: in.Principal.Email, Name: in.Principal.Name}
	resolved, err := resolveGrantPrincipal(c, h.deps.repository, in.Address, principal)
	if err != nil {
		respondGrantPrincipalError(c, err)
		return
	}
	if !validGrantRoleFor(in.Role, resolved) {
		refuse(c, http.StatusBadRequest, "admin_not_everyone", "Admin is for a person or a bot, not for everyone.")
		return
	}
	g, err := h.deps.repository.CreateGrant(c.Request.Context(), "folder", c.Param("id"), resolved, in.Role, *current(c))
	if err != nil {
		internalErr(c, err)
		return
	}
	g.ResourceType, g.ResourceID = "folder", c.Param("id")
	c.JSON(http.StatusCreated, g)
}

// PatchFolderGrant godoc
// @Summary Update folder grant
// @Description Changes the role of a member of a project. The caller needs the admin role on the project. Only a grant on a project gives admin.
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param grant_id path string true "Grant ID"
// @Param body body object{role=string} true "The new role: viewer, commenter, editor or admin"
// @Success 200 {object} repo.Grant
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/grants/{grant_id} [patch]
func (h handlers) patchFolderGrant(c *gin.Context) {
	chain, ok := h.needProjectAdmin(c, c.Param("id"))
	if !ok || refusePersonalMembers(c, chain) {
		return
	}
	var in struct {
		Role repo.Role `json:"role"`
	}
	if !requireJSON(c) {
		return
	}
	valid := validGrantRole
	if isProject(chain) {
		valid = validProjectGrantRole
	}
	if err := c.ShouldBindJSON(&in); err != nil || !valid(in.Role) {
		badRequest(c, "invalid grant")
		return
	}
	if in.Role == repo.RoleAdmin {
		grants, err := h.deps.repository.ListGrants(c.Request.Context(), c.Param("id"))
		if err != nil {
			internalErr(c, err)
			return
		}
		for _, g := range grants {
			if g.ID == c.Param("grant_id") && !validGrantRoleFor(in.Role, g.Principal) {
				refuse(c, http.StatusBadRequest, "admin_not_everyone", "Admin is for a person or a bot, not for everyone.")
				return
			}
		}
	}
	g, err := h.deps.repository.UpdateGrant(c.Request.Context(), c.Param("id"), c.Param("grant_id"), in.Role, *current(c))
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	h.folderAccessChanged(c)
	c.JSON(http.StatusOK, g)
}

// DeleteFolderGrant godoc
// @Summary Delete folder grant
// @Description Removes a member of a project, or a grant that a folder below a project kept from before. The caller needs the admin role on the project.
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Folder ID"
// @Param grant_id path string true "Grant ID"
// @Success 204
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/folders/{id}/grants/{grant_id} [delete]
func (h handlers) deleteFolderGrant(c *gin.Context) {
	if _, ok := h.needProjectAdmin(c, c.Param("id")); !ok {
		return
	}
	if err := h.deps.repository.DeleteGrant(c.Request.Context(), c.Param("id"), c.Param("grant_id"), *current(c)); err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	h.folderAccessChanged(c)
	c.Status(http.StatusNoContent)
}
