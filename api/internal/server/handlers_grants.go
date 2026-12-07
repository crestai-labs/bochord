package server

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/bots"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// resolveGrantPrincipal turns a grant request's address or inline principal
// spec into a concrete auth.Principal.
// Sentinel errors returned by resolveGrantPrincipal so callers can map them to
// HTTP responses without matching on error message text.
var (
	errInvalidAddress       = errors.New("invalid grant address")
	errPrincipalIDRequired  = errors.New("principal id required")
	errUnknownUserEmail     = errors.New("unknown user email")
	errGoogleGroupsDisabled = errors.New("google groups disabled")
)

// respondGrantPrincipalError maps a resolveGrantPrincipal failure onto its HTTP
// response. Document and folder sharing resolve principals identically, so the
// mapping lives here rather than being repeated per resource. principalType is
// the requested type, which decides whether an unclassified failure is a
// Google directory outage or a server fault.
func respondGrantPrincipalError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, errInvalidAddress):
		refuse(c, http.StatusBadRequest, "not_an_address", "That doesn't look like an email or bot address.")
	case errors.Is(err, errPrincipalIDRequired):
		badRequest(c, "principal id, user email, or service account name is required")
	case errors.Is(err, errUnknownUserEmail):
		refuse(c, http.StatusBadRequest, "no_such_user", "No bochord user exists for that email. Ask them to sign in once, then try again.")
	case errors.Is(err, errGoogleGroupsDisabled):
		refuse(c, http.StatusBadRequest, "groups_unavailable", "Google Group sharing is not available")
	case errors.Is(err, repo.ErrNotFound):
		notFound(c)
	default:
		internalErr(c, err)
	}
}

type grantPrincipalInput struct {
	Type  auth.PrincipalType `json:"type" enums:"user,service_account,anyone"`
	ID    string             `json:"id,omitempty"`
	Email string             `json:"email,omitempty"`
	Name  string             `json:"name,omitempty"`
}

type grantInput struct {
	Address   string              `json:"address,omitempty"`
	Principal grantPrincipalInput `json:"principal"`
	Role      repo.Role           `json:"role" enums:"viewer,commenter,editor"`
}

// projectGrantInput is a grant on a project, which may also give admin.
type projectGrantInput struct {
	Address   string              `json:"address,omitempty"`
	Principal grantPrincipalInput `json:"principal"`
	Role      repo.Role           `json:"role" enums:"viewer,commenter,editor,admin"`
}

func resolveGrantPrincipal(c *gin.Context, r repo.Repository, address string, principal auth.Principal) (auth.Principal, error) {
	// The "anyone" principal is the whole-server audience; it has no address and
	// no backing record to resolve.
	if principal.Type == auth.PrincipalAnyone {
		return auth.Principal{Type: auth.PrincipalAnyone}, nil
	}
	// This server has no group directory, so it shares with no group.
	if principal.Type == auth.PrincipalGoogleGroup {
		return auth.Principal{}, errGoogleGroupsDisabled
	}
	if address != "" {
		var err error
		principal, err = grantPrincipalFromAddress(address)
		if err != nil {
			return auth.Principal{}, err
		}
	}
	return resolveStoredGrantPrincipal(c.Request.Context(), r, principal)
}

func grantPrincipalFromAddress(address string) (auth.Principal, error) {
	_, domain, ok := bots.Split(address)
	if !ok {
		return auth.Principal{}, errInvalidAddress
	}
	if strings.HasSuffix(domain, ".bot") {
		return auth.Principal{Type: auth.PrincipalServiceAccount, Name: address}, nil
	}
	return auth.Principal{Type: auth.PrincipalUser, Email: address}, nil
}

func resolveStoredGrantPrincipal(ctx context.Context, r repo.Repository, principal auth.Principal) (auth.Principal, error) {
	switch {
	case principal.Type == auth.PrincipalUser && principal.ID == "" && principal.Email != "":
		p, err := r.UserByEmail(ctx, principal.Email)
		if errors.Is(err, repo.ErrNotFound) {
			return auth.Principal{}, errUnknownUserEmail
		}
		if err != nil {
			return auth.Principal{}, err
		}
		return p, nil
	case principal.Type == auth.PrincipalServiceAccount && principal.ID == "" && principal.Name != "":
		sa, err := r.GetServiceAccountByName(ctx, principal.Name)
		if err != nil {
			return auth.Principal{}, err
		}
		return auth.Principal{Type: auth.PrincipalServiceAccount, ID: sa.ID, Name: sa.Name}, nil
	default:
		if principal.ID == "" {
			return auth.Principal{}, errPrincipalIDRequired
		}
		if principal.Type == auth.PrincipalUser {
			return r.ResolveUser(ctx, principal.ID)
		}
		exists, err := r.PrincipalExists(ctx, principal)
		if err != nil {
			return auth.Principal{}, err
		}
		if !exists {
			return auth.Principal{}, repo.ErrNotFound
		}
		return principal, nil
	}
}

// createGrantResponse is the payload of POST /v1/documents/{id}/grants.
type createGrantResponse struct {
	ID        string         `json:"id"`
	Resource  grantResource  `json:"resource"`
	Principal grantPrincipal `json:"principal"`
	Role      repo.Role      `json:"role"`
	GrantedBy grantGrantedBy `json:"granted_by"`
}

type grantResource struct {
	Type string `json:"type"`
	ID   string `json:"id"`
}

type grantPrincipal struct {
	Type  auth.PrincipalType `json:"type"`
	ID    string             `json:"id"`
	Email string             `json:"email,omitempty"`
	Name  string             `json:"name,omitempty"`
}

type grantGrantedBy struct {
	ID    string `json:"id"`
	Email string `json:"email"`
}

// CreateGrant godoc
// @Summary Create document grant
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Description Shares one document. The caller needs the editor role on it; an admin of its project has that role. A grant on a document gives at most editor.
// @Param id path string true "Document ID"
// @Param grant body grantInput true "Grant target and role"
// @Success 201 {object} createGrantResponse
// @Router /v1/documents/{id}/grants [post]
func (h handlers) createGrant(c *gin.Context) {
	if !h.needDocRole(c, c.Param("id"), repo.RoleEditor) {
		return
	}
	p := current(c)
	var in grantInput
	if !requireJSON(c) {
		return
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		badRequest(c, "invalid grant")
		return
	}
	if !validGrantRole(in.Role) {
		badRequest(c, "invalid role")
		return
	}
	principal := auth.Principal{Type: in.Principal.Type, ID: in.Principal.ID, Email: in.Principal.Email, Name: in.Principal.Name}
	resolved, err := resolveGrantPrincipal(c, h.deps.repository, in.Address, principal)
	if err != nil {
		respondGrantPrincipalError(c, err)
		return
	}
	g, err := h.deps.repository.CreateGrant(c.Request.Context(), "document", c.Param("id"), resolved, in.Role, *p)
	if err != nil {
		internalErr(c, err)
		return
	}
	incGrant("created", string(g.Role), string(g.Principal.Type), actorType(c))
	c.JSON(http.StatusCreated, createGrantResponse{
		ID:       g.ID,
		Resource: grantResource{Type: "document", ID: g.DocumentID},
		Principal: grantPrincipal{
			Type:  g.Principal.Type,
			ID:    g.Principal.ID,
			Email: g.Principal.Email,
			Name:  g.Principal.Name,
		},
		Role:      g.Role,
		GrantedBy: grantGrantedBy{ID: g.GrantedBy.ID, Email: g.GrantedBy.Email},
	})
}

// PatchGrant godoc
// @Summary Update document grant
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Param grant_id path string true "Grant ID"
// @Success 200 {object} repo.Grant
// @Router /v1/documents/{id}/grants/{grant_id} [patch]
func (h handlers) patchGrant(c *gin.Context) {
	if !h.needDocRole(c, c.Param("id"), repo.RoleEditor) {
		return
	}
	var in struct {
		Role repo.Role `json:"role"`
	}
	if !requireJSON(c) {
		return
	}
	if err := c.ShouldBindJSON(&in); err != nil || !validGrantRole(in.Role) {
		badRequest(c, "invalid grant")
		return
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
	incGrant("updated", string(g.Role), string(g.Principal.Type), actorType(c))
	h.accessChanged(c, c.Param("id"))
	c.JSON(http.StatusOK, g)
}

// DeleteGrant godoc
// @Summary Delete document grant
// @Tags grants
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Param grant_id path string true "Grant ID"
// @Success 204
// @Router /v1/documents/{id}/grants/{grant_id} [delete]
func (h handlers) deleteGrant(c *gin.Context) {
	if !h.needDocRole(c, c.Param("id"), repo.RoleEditor) {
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
	incGrant("deleted", labelUnknown, labelUnknown, actorType(c))
	h.accessChanged(c, c.Param("id"))
	c.Status(http.StatusNoContent)
}

// accessChanged tells the open streams of a document that its access
// changed: a grant changed or went, or the document moved to another folder.
// A viewer who lost access then stops getting the text that people type at
// once, and not at the next keep-alive. The change is saved, so a failure
// here is only logged.
func (h handlers) accessChanged(c *gin.Context, documentID string) {
	ctx := c.Request.Context()
	event := repo.DocumentKVEvent{DocumentID: documentID, Kind: repo.DocumentEventAccess, UpdatedBy: current(c)}
	if err := h.deps.documentKVEvents.Relay(ctx, event); err != nil {
		slog.WarnContext(ctx, "document access relay failed", slog.String("document_id", documentID), slog.Any("error", err))
	}
}

// folderAccessChanged tells all open streams that access changed, with one
// event of no document: a change of a folder changes the access of each
// document under it. Each stream examines the access of its viewer, as at a
// keep-alive, once for the folder changes of folderAccessDelay.
func (h handlers) folderAccessChanged(c *gin.Context) { h.accessChanged(c, "") }
