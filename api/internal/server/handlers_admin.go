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
	if _, ok := h.deps.repository.(adminStore); !ok {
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

func (h handlers) adminRoutes(g *gin.RouterGroup, writeLimit gin.HandlerFunc) {
	g.GET("/users", h.adminListUsers)
	g.POST("/users/:id/disable", writeLimit, h.adminSetUserDisabled(true))
	g.POST("/users/:id/enable", writeLimit, h.adminSetUserDisabled(false))
	g.GET("/service-accounts", h.adminListServiceAccounts)
	g.POST("/service-accounts/:id/disable", writeLimit, h.adminSetServiceAccountDisabled(true))
	g.POST("/service-accounts/:id/enable", writeLimit, h.adminSetServiceAccountDisabled(false))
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
			badRequest(c, "You cannot stop yourself.")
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
