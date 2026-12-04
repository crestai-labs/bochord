package server_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/server"
)

// With a wildcard render origin each document renders on a hostname of its
// own, and on no other: the browser then keeps documents apart.
func TestWildcardRenderOriginIsolatesDocuments(t *testing.T) {
	e := newConfiguredTestEnv(t, server.Config{
		Environment:   "test",
		AppOrigin:     "https://docs.example",
		RenderOrigin:  "https://*.render.example",
		SessionSecret: "test-secret",
	})
	renderURL := func(docID, verID string) *url.URL {
		t.Helper()
		rr := do(t, e.h, http.MethodPost, "https://docs.example/v1/documents/"+docID+"/versions/"+verID+"/render-token", "", map[string]string{
			"X-Test-Principal": principalHeader(fixtureOwner),
		})
		assertStatus(t, rr, http.StatusOK)
		var tok struct {
			URL string `json:"url"`
		}
		if err := json.Unmarshal(rr.Body.Bytes(), &tok); err != nil {
			t.Fatal(err)
		}
		u, err := url.Parse(tok.URL)
		if err != nil {
			t.Fatal(err)
		}
		return u
	}
	docA, verA := e.createDocument("A", "<html><body>secret of A</body></html>", fixtureOwner)
	docB, verB := e.createDocument("B", "<html><body>secret of B</body></html>", fixtureOwner)
	a, b := renderURL(docA, verA), renderURL(docB, verB)

	if want := "d-" + strings.TrimPrefix(docA, "doc_") + ".render.example"; a.Host != want {
		t.Fatalf("render host of A = %q, want %q", a.Host, want)
	}
	if a.Host == b.Host {
		t.Fatalf("A and B render on the same host %q", a.Host)
	}

	own := do(t, e.h, http.MethodGet, a.String(), "", nil)
	assertStatus(t, own, http.StatusOK)
	if !strings.Contains(own.Body.String(), "secret of A") {
		t.Fatalf("render of A on its own host has no content")
	}
	if got := own.Header().Get("X-Frame-Options"); got != "" {
		t.Fatalf("render X-Frame-Options = %q: the app must be able to frame a render", got)
	}
	if got := own.Header().Get("Content-Security-Policy"); !strings.Contains(got, "frame-ancestors https://docs.example") {
		t.Fatalf("render Content-Security-Policy = %q", got)
	}

	// The same path and token on the hostname of B: B's origin must not be
	// able to load A.
	onB := *a
	onB.Host = b.Host
	assertStatus(t, do(t, e.h, http.MethodGet, onB.String(), "", nil), http.StatusNotFound)

	// Nor the app hostname, nor the bare render domain.
	for _, host := range []string{"docs.example", "render.example"} {
		other := *a
		other.Host = host
		if rr := do(t, e.h, http.MethodGet, other.String(), "", nil); rr.Code == http.StatusOK {
			t.Fatalf("render of A answered on %q", host)
		}
	}
}

// No page may frame the app, and a window that another origin opens on the
// app gets no reference to it.
func TestAppPagesRefuseFramingAndOpeners(t *testing.T) {
	e := newConfiguredTestEnv(t, server.Config{
		Environment:   "test",
		AppOrigin:     "https://docs.example",
		RenderOrigin:  "https://*.render.example",
		SessionSecret: "test-secret",
	})
	for _, path := range []string{"/", "/app/d/doc_x", "/v1/me"} {
		rr := do(t, e.h, http.MethodGet, "https://docs.example"+path, "", nil)
		if got := rr.Header().Get("X-Frame-Options"); got != "DENY" {
			t.Errorf("%s: X-Frame-Options = %q, want DENY", path, got)
		}
		if got := rr.Header().Get("Content-Security-Policy"); !strings.Contains(got, "frame-ancestors 'none'") {
			t.Errorf("%s: Content-Security-Policy = %q, want frame-ancestors 'none'", path, got)
		}
		if got := rr.Header().Get("Cross-Origin-Opener-Policy"); got != "same-origin" {
			t.Errorf("%s: Cross-Origin-Opener-Policy = %q, want same-origin", path, got)
		}
	}
}
