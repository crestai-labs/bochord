package server

import (
	"net/http"
	"slices"
	"strings"

	"github.com/gin-gonic/gin"
)

// movedOriginMiddleware serves requests that arrive on a previous app origin
// of this deployment. Browsers, the CLI, and scripts get a permanent redirect
// to the same path on the app origin.
func movedOriginMiddleware(appOrigin string, previousOrigins []string) gin.HandlerFunc {
	appOrigin = strings.TrimRight(appOrigin, "/")
	return func(c *gin.Context) {
		if !slices.ContainsFunc(previousOrigins, func(origin string) bool { return hostMatchesOrigin(c.Request.Host, origin) }) {
			return
		}
		c.Redirect(http.StatusPermanentRedirect, appOrigin+c.Request.URL.RequestURI())
		c.Abort()
	}
}
