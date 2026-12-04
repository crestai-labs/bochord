package server

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/auth"
)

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
