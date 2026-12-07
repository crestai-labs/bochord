package server

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// The administration of the deployment. An administrator is a person whose
// email address BOCHORD_ADMIN_EMAILS lists. An administrator sees who can
// reach what, and stops people and bots, but reads nothing more than anyone
// else: the routes here never return the title of a document, the name of a
// folder below a project, a body or a comment, and the other routes do not
// know administrators at all.

// adminStore is what the administration needs of the store.
type adminStore interface {
	ListAdminUsers(ctx context.Context) ([]repo.AdminUser, error)
	AdminSetUserDisabled(ctx context.Context, id string, disabled bool, by auth.Principal) error
	ListAdminServiceAccounts(ctx context.Context) ([]repo.AdminServiceAccount, error)
	AdminSetServiceAccountDisabled(ctx context.Context, id string, disabled bool, by auth.Principal) error
	ListAdminActions(ctx context.Context, limit int) ([]repo.AdminAction, error)
}

// adminProjectStore is what the administration of projects and scripts
// needs of the store.
type adminProjectStore interface {
	ListAdminProjects(ctx context.Context) ([]repo.AdminProject, error)
	AdminProjectMembers(ctx context.Context, id string) ([]repo.AdminMember, error)
	AdminTransferProject(ctx context.Context, id string, to, by auth.Principal) error
	ListAdminScripts(ctx context.Context) ([]repo.AdminScript, error)
	AdminSetScriptsAllowed(ctx context.Context, docID string, allowed bool, by auth.Principal) error
}

// adminActionsShown is how many of the newest records the log shows.
const adminActionsShown = 200

func adminSet(emails []string) map[string]bool {
	out := map[string]bool{}
	for _, e := range emails {
		if e = strings.ToLower(strings.TrimSpace(e)); e != "" {
			out[e] = true
		}
	}
	return out
}

// isAdmin reports whether p is an administrator: a person, signed in, whose
// email address the configuration lists. A bot never is, whoever owns it.
func (d dependencies) isAdmin(p *auth.Principal) bool {
	return p != nil && p.Type == auth.PrincipalUser && p.Email != "" && d.admins[strings.ToLower(p.Email)]
}

func (d dependencies) isAdminEmail(email string) bool {
	return email != "" && d.admins[strings.ToLower(email)]
}

// requireAdmin answers 404 to everyone but an administrator, so that the
// routes do not show that they exist.
func (h handlers) requireAdmin(c *gin.Context) {
	if !h.deps.isAdmin(current(c)) {
		c.Abort()
		notFound(c)
		return
	}
	_, projects := h.deps.repository.(adminProjectStore)
	if _, ok := h.deps.repository.(adminStore); !ok || !projects {
		c.Abort()
		notFound(c)
		return
	}
	c.Next()
}

func (h handlers) adminStore() adminStore {
	store, _ := h.deps.repository.(adminStore)
	return store
}

func (h handlers) adminProjectStore() adminProjectStore {
	store, _ := h.deps.repository.(adminProjectStore)
	return store
}

func (h handlers) adminRoutes(g *gin.RouterGroup, writeLimit gin.HandlerFunc) {
	g.GET("/users", h.adminListUsers)
	g.POST("/users/:id/disable", writeLimit, h.adminSetUserDisabled(true))
	g.POST("/users/:id/enable", writeLimit, h.adminSetUserDisabled(false))
	g.GET("/service-accounts", h.adminListServiceAccounts)
	g.POST("/service-accounts/:id/disable", writeLimit, h.adminSetServiceAccountDisabled(true))
	g.POST("/service-accounts/:id/enable", writeLimit, h.adminSetServiceAccountDisabled(false))
	g.GET("/projects", h.adminListProjects)
	g.GET("/projects/:id/members", h.adminProjectMembers)
	g.POST("/projects/:id/owner", writeLimit, h.adminTransferProject)
	g.GET("/scripts", h.adminListScripts)
	g.POST("/scripts/:id/allow", writeLimit, h.adminSetScriptsAllowed(true))
	g.POST("/scripts/:id/revoke", writeLimit, h.adminSetScriptsAllowed(false))
	g.GET("/actions", h.adminListActions)
}

// adminListUsers godoc
// @Summary List users (administrators)
// @Description Every user, signed in or not, with the first and the last sign-in, whether they are stopped, and how many shared projects and bots each owns. Only an administrator of the deployment; 404 for anyone else.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.AdminUser]
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/users [get]
func (h handlers) adminListUsers(c *gin.Context) {
	users, err := h.adminStore().ListAdminUsers(c.Request.Context())
	if err != nil {
		internalErr(c, err)
		return
	}
	for i := range users {
		users[i].Admin = h.deps.isAdminEmail(users[i].Email)
	}
	c.JSON(http.StatusOK, listResponse[repo.AdminUser]{Items: users})
}

// adminDisableUser godoc
// @Summary Stop or start a user (administrators)
// @Description disable stops the user: they cannot sign in, and their sessions, CLI and MCP tokens, and the keys of the bots they own stop working. enable lets them sign in again; the ended sessions and tokens stay ended. An administrator cannot stop themselves.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "User ID"
// @Success 204
// @Failure 400 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/users/{id}/disable [post]
// @Router /v1/admin/users/{id}/enable [post]
func (h handlers) adminSetUserDisabled(disabled bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		me := current(c)
		id := c.Param("id")
		if disabled && id == me.ID {
			refuse(c, http.StatusBadRequest, "cannot_stop_self", "You cannot stop yourself.")
			return
		}
		err := h.adminStore().AdminSetUserDisabled(c.Request.Context(), id, disabled, *me)
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		if err != nil {
			internalErr(c, err)
			return
		}
		c.Status(http.StatusNoContent)
	}
}

// adminListServiceAccounts godoc
// @Summary List bots (administrators)
// @Description Every bot with its owner, when it was made, whether it is stopped and by whom, and when a key of it was used last. Only an administrator of the deployment; 404 for anyone else.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.AdminServiceAccount]
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/service-accounts [get]
func (h handlers) adminListServiceAccounts(c *gin.Context) {
	items, err := h.adminStore().ListAdminServiceAccounts(c.Request.Context())
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.AdminServiceAccount]{Items: items})
}

// adminDisableServiceAccount godoc
// @Summary Stop or start a bot (administrators)
// @Description disable stops the bot: its keys stop working, and its owner cannot start it again. enable starts it again.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Service account ID"
// @Success 204
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/service-accounts/{id}/disable [post]
// @Router /v1/admin/service-accounts/{id}/enable [post]
func (h handlers) adminSetServiceAccountDisabled(disabled bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		err := h.adminStore().AdminSetServiceAccountDisabled(c.Request.Context(), c.Param("id"), disabled, *current(c))
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		if err != nil {
			internalErr(c, err)
			return
		}
		c.Status(http.StatusNoContent)
	}
}

// adminListActions godoc
// @Summary What the administrators did
// @Description The newest 200 records of what the administrators did, the newest first. Only an administrator of the deployment; 404 for anyone else.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.AdminAction]
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/actions [get]
func (h handlers) adminListActions(c *gin.Context) {
	items, err := h.adminStore().ListAdminActions(c.Request.Context(), adminActionsShown)
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.AdminAction]{Items: items})
}

// adminListProjects godoc
// @Summary List projects (administrators)
// @Description Every project with its owner, its members, the documents in it and the last change. Of My project of each person, only that it exists, its owner and the number of documents. Never the names of the folders or documents in a project. Only an administrator of the deployment; 404 for anyone else.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.AdminProject]
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/projects [get]
func (h handlers) adminListProjects(c *gin.Context) {
	items, err := h.adminProjectStore().ListAdminProjects(c.Request.Context())
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.AdminProject]{Items: items})
}

// adminProjectMembers godoc
// @Summary Members of a project (administrators)
// @Description The owner and each grant on a shared project, the highest role first. 404 for My project.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Project ID"
// @Success 200 {object} listResponse[repo.AdminMember]
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/projects/{id}/members [get]
func (h handlers) adminProjectMembers(c *gin.Context) {
	items, err := h.adminProjectStore().AdminProjectMembers(c.Request.Context(), c.Param("id"))
	if errors.Is(err, repo.ErrNotFound) {
		notFound(c)
		return
	}
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.AdminMember]{Items: items})
}

// adminTransferProject godoc
// @Summary Give the project of a stopped person to another (administrators)
// @Description Only for a shared project whose owner is a stopped person, as one who left; 409 owner_active otherwise. The new owner is a person who signed in and is not stopped. The previous owner stays as an editor. The change is recorded with the administrator.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Project ID"
// @Param body body object{address=string} true "Email address of the new owner"
// @Success 204
// @Failure 400 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Failure 409 {object} errorEnvelope
// @Router /v1/admin/projects/{id}/owner [post]
func (h handlers) adminTransferProject(c *gin.Context) {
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
	err = h.adminProjectStore().AdminTransferProject(c.Request.Context(), c.Param("id"), target, *current(c))
	switch {
	case errors.Is(err, repo.ErrNotFound):
		notFound(c)
	case errors.Is(err, repo.ErrOwnerActive):
		c.JSON(http.StatusConflict, errorResponse("owner_active", "Only the project of a stopped person moves to another owner.", nil))
	case errors.Is(err, repo.ErrUserDisabled):
		refuse(c, http.StatusBadRequest, "person_stopped", "That person is stopped.")
	case errors.Is(err, repo.ErrConflict):
		refuse(c, http.StatusConflict, "project_name_taken", "They own a project of the same name already.")
	case err != nil:
		internalErr(c, err)
	default:
		h.folderAccessChanged(c)
		c.Status(http.StatusNoContent)
	}
}

// adminScriptsResponse lists the documents whose scripts may run.
type adminScriptsResponse struct {
	Items []repo.AdminScript `json:"items"`
	// PerDocument is false when the deployment runs the scripts of every
	// document (BOCHORD_RENDER_SCRIPTS=allow).
	PerDocument bool `json:"per_document"`
}

// adminListScripts godoc
// @Summary Documents whose scripts may run (administrators)
// @Description Each document whose scripts may run, with its project, its owner and when it was allowed. The title only of a document that the administrator may read.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} adminScriptsResponse
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/scripts [get]
func (h handlers) adminListScripts(c *gin.Context) {
	ctx := c.Request.Context()
	items, err := h.adminProjectStore().ListAdminScripts(ctx)
	if err != nil {
		internalErr(c, err)
		return
	}
	for i := range items {
		readable, title, err := h.adminReadableTitle(ctx, *current(c), items[i].DocumentID)
		if err != nil {
			internalErr(c, err)
			return
		}
		items[i].Readable, items[i].Title = readable, title
	}
	c.JSON(http.StatusOK, adminScriptsResponse{Items: items, PerDocument: h.deps.renderScriptsPerDoc})
}

// adminReadableTitle is the title of the document when p may read it, by
// the rules for everyone.
func (h handlers) adminReadableTitle(ctx context.Context, p auth.Principal, docID string) (bool, string, error) {
	role, err := h.deps.repository.RoleForDocument(ctx, p, docID)
	if err != nil || !atLeast(role, repo.RoleViewer) {
		return false, "", err
	}
	doc, err := h.deps.repository.GetDocument(ctx, docID)
	if err != nil {
		return false, "", err
	}
	return true, doc.Title, nil
}

// adminAllowScripts godoc
// @Summary Allow or revoke the scripts of a document (administrators)
// @Description revoke renders the document without its scripts. allow lets them run, only for a document that the administrator may read; 404 otherwise. Both are recorded.
// @Tags admin
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Success 204
// @Failure 404 {object} errorEnvelope
// @Router /v1/admin/scripts/{id}/allow [post]
// @Router /v1/admin/scripts/{id}/revoke [post]
func (h handlers) adminSetScriptsAllowed(allowed bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		docID := c.Param("id")
		if allowed {
			readable, _, err := h.adminReadableTitle(c.Request.Context(), *current(c), docID)
			if err != nil {
				internalErr(c, err)
				return
			}
			if !readable {
				notFound(c)
				return
			}
		}
		err := h.adminProjectStore().AdminSetScriptsAllowed(c.Request.Context(), docID, allowed, *current(c))
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		if err != nil {
			internalErr(c, err)
			return
		}
		c.Status(http.StatusNoContent)
	}
}
