package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func movedTestEngine() *gin.Engine {
	r := gin.New()
	r.Use(movedOriginMiddleware("https://new.example", []string{"https://old.example"}))
	r.GET("/readyz", func(c *gin.Context) { c.String(http.StatusOK, "ok") })
	return r
}

func serveMoved(method, target, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	rr := httptest.NewRecorder()
	movedTestEngine().ServeHTTP(rr, req)
	return rr
}

func TestMovedOriginRedirectsToTheSamePathOnTheAppOrigin(t *testing.T) {
	rr := serveMoved(http.MethodPost, "https://old.example/v1/documents?x=1", "{}")
	if rr.Code != http.StatusPermanentRedirect || rr.Header().Get("Location") != "https://new.example/v1/documents?x=1" {
		t.Fatalf("status=%d location=%q", rr.Code, rr.Header().Get("Location"))
	}
	if rr := serveMoved(http.MethodGet, "https://new.example/readyz", ""); rr.Code != http.StatusOK {
		t.Fatalf("app origin request status = %d, want 200", rr.Code)
	}
}
