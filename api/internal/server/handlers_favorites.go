package server

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/repo"
)

func (h handlers) listFavorites(c *gin.Context) {
	items, err := h.deps.repository.ListFavorites(c.Request.Context(), *current(c))
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[repo.Favorite]{Items: items})
}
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
func (h handlers) deleteFavorite(c *gin.Context) {
	if err := h.deps.repository.DeleteFavorite(c.Request.Context(), *current(c), c.Param("resource_type"), c.Param("resource_id")); err != nil {
		internalErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
