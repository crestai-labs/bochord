package server

import "github.com/gin-gonic/gin"

// appShieldMiddleware keeps other pages away from the app's own pages. A
// document is untrusted HTML that its reader's browser runs. Without these
// headers a document could put an app page in a frame, or open one in a
// window, and reach from there into the render frame of another document.
// No page may frame the app, and a window that another origin opens on the
// app gets no reference back to it.
//
// The headers go on the app hostname only. Renders set their own policy, and
// the app must be able to frame them.
func appShieldMiddleware(d dependencies) gin.HandlerFunc {
	return func(c *gin.Context) {
		if d.isAppOnlyHost(c.Request.Host) {
			h := c.Writer.Header()
			h.Set("X-Frame-Options", "DENY")
			h.Set("Content-Security-Policy", "frame-ancestors 'none'")
			h.Set("Cross-Origin-Opener-Policy", "same-origin")
		}
		c.Next()
	}
}

// isAppOnlyHost reports whether host is the app hostname and serves no
// renders. With one hostname for both (local development only) it is false:
// the app frames its renders there.
func (d dependencies) isAppOnlyHost(host string) bool {
	return d.appOrigin != "" && d.renderOrigin != "" && hostMatchesOrigin(host, d.appOrigin) && !d.matchesRenderOrigin(host)
}
