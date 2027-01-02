package server

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/repo"
)

// ListFavorites godoc
// @Summary List favorites
// @Description The documents and folders that the caller marked as favorites.
// @Tags favorites
// @Security bearerAuth
// @Security cookieAuth
// @Success 200 {object} listResponse[repo.Favorite]
// @Router /v1/favorites [get]
func (h handlers) listFavorites(c *gin.Context) {
	items, err := h.deps.repository.ListFavorites(c.Request.Context(), *current(c))
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.Favorite]{Items: items})
}

// PutFavorite godoc
// @Summary Add a favorite
// @Description The caller needs the viewer role on the document or the folder.
// @Tags favorites
// @Security bearerAuth
// @Security cookieAuth
// @Param resource_type path string true "Kind of the resource" Enums(document, folder)
// @Param resource_id path string true "Document ID or folder ID"
// @Success 204
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/favorites/{resource_type}/{resource_id} [put]
func (h handlers) putFavorite(c *gin.Context) {
	rt, rid := c.Param("resource_type"), c.Param("resource_id")
	switch rt {
	case "document":
		if !h.needDocRole(c, rid, repo.RoleViewer) {
			return
		}
	case "folder":
		if !h.needFolderRole(c, rid, repo.RoleViewer) {
			return
		}
	default:
		badRequest(c, "resource_type must be document or folder")
		return
	}
	if err := h.deps.repository.PutFavorite(c.Request.Context(), *current(c), rt, rid); err != nil {
		internalErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// DeleteFavorite godoc
// @Summary Remove a favorite
// @Tags favorites
// @Security bearerAuth
// @Security cookieAuth
// @Param resource_type path string true "Kind of the resource" Enums(document, folder)
// @Param resource_id path string true "Document ID or folder ID"
// @Success 204
// @Router /v1/favorites/{resource_type}/{resource_id} [delete]
func (h handlers) deleteFavorite(c *gin.Context) {
	if err := h.deps.repository.DeleteFavorite(c.Request.Context(), *current(c), c.Param("resource_type"), c.Param("resource_id")); err != nil {
		internalErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
