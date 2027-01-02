package server

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/auth"
)

// SearchUsers godoc
// @Summary Search users
// @Description Finds people who have signed in, at most 8. A q of fewer than 2 characters gives an empty list.
// @Tags auth
// @Security bearerAuth
// @Security cookieAuth
// @Param q query string true "Part of an email address or a name"
// @Success 200 {object} listResponse[auth.Principal]
// @Router /v1/users [get]
func (h handlers) searchUsers(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	if len(q) < 2 {
		c.JSON(http.StatusOK, listResponse[auth.Principal]{Items: []auth.Principal{}})
		return
	}
	ctx := c.Request.Context()
	items, err := h.deps.repository.SearchUsersByEmail(ctx, q)
	if err != nil {
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, listResponse[auth.Principal]{Items: items})
}
