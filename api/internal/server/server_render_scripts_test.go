package server_test

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"testing"

	"github.com/razorpay/slashdocs/api/internal/server"
)

// With scripts set per document, a document renders with a policy that runs
// only the scripts of the wrapper, until the operator allows its scripts.
func TestRenderRunsDocumentScriptsOnlyWhenAllowed(t *testing.T) {
	e := newConfiguredTestEnv(t, server.Config{
		Environment:              "test",
		AppOrigin:                "https://docs.example",
		RenderOrigin:             "https://render.example",
		RenderAllowedHosts:       []string{"fonts.example.net"},
		RenderScriptsPerDocument: true,
		SessionSecret:            "test-secret",
	})
	docID, verID := e.createDocument("Doc", `<html><head><script>steal()</script></head><body onload="steal()">text</body></html>`, fixtureOwner)
	render := func() (csp, body string) {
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
		page := do(t, e.h, http.MethodGet, tok.URL, "", nil)
		assertStatus(t, page, http.StatusOK)
		return page.Header().Get("Content-Security-Policy"), page.Body.String()
	}

	csp, body := render()
	nonce := regexp.MustCompile(`script-src 'nonce-([A-Za-z0-9_-]{20,})';`).FindStringSubmatch(csp)
	if nonce == nil {
		t.Fatalf("Content-Security-Policy = %q, want script-src with only a nonce", csp)
	}
	for _, want := range []string{"default-src 'none'", "connect-src 'none'", "frame-src 'none'", "form-action 'none'", "img-src https://fonts.example.net data: blob:", "frame-ancestors https://docs.example"} {
		if !strings.Contains(csp, want) {
			t.Errorf("Content-Security-Policy = %q, want %q", csp, want)
		}
	}
	if strings.Contains(csp, "unsafe-eval") || strings.Contains(csp, "script-src 'unsafe-inline'") {
		t.Errorf("Content-Security-Policy = %q lets document scripts run", csp)
	}
	if got := strings.Count(body, `<script nonce="`+nonce[1]+`">`); got != 2 {
		t.Errorf("wrapper has %d scripts with the nonce, want 2", got)
	}
	// The document is in the srcdoc attribute: it holds no nonce and no prelude.
	// (The bridge names the prelude too, so the whole page is not the place to
	// look.)
	srcdoc := regexp.MustCompile(`srcdoc="([^"]*)"`).FindStringSubmatch(body)
	if srcdoc == nil || !strings.Contains(srcdoc[1], "text") {
		t.Fatalf("wrapper has no srcdoc with the document")
	}
	if strings.Contains(srcdoc[1], "slashdocs-bootstrap") || strings.Contains(srcdoc[1], nonce[1]) {
		t.Errorf("document without scripts got the prelude script or the nonce: %s", srcdoc[1])
	}
	if n := strings.Count(body, nonce[1]); n != 2 {
		t.Errorf("the nonce appears %d times in the page, want 2 (only on wrapper scripts)", n)
	}
	second, _ := render()
	if second == csp {
		t.Errorf("two renders share a nonce")
	}

	if err := e.store.SetDocumentScriptsAllowed(context.Background(), docID, true); err != nil {
		t.Fatal(err)
	}
	csp, body = render()
	if !strings.Contains(csp, "script-src 'self' https://fonts.example.net 'unsafe-inline'") || strings.Contains(csp, "nonce-") {
		t.Errorf("Content-Security-Policy of an allowed document = %q", csp)
	}
	if srcdoc := regexp.MustCompile(`srcdoc="([^"]*)"`).FindStringSubmatch(body); srcdoc == nil || !strings.Contains(srcdoc[1], "slashdocs-bootstrap") {
		t.Errorf("allowed document has no prelude script")
	}
}

// Without the per-document setting every document runs its scripts.
func TestRenderRunsScriptsOfEveryDocumentByDefaultConfig(t *testing.T) {
	e := newConfiguredTestEnv(t, server.Config{
		Environment:   "test",
		AppOrigin:     "https://docs.example",
		RenderOrigin:  "https://render.example",
		SessionSecret: "test-secret",
	})
	docID, verID := e.createDocument("Doc", `<html><body>text</body></html>`, fixtureOwner)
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
	page := do(t, e.h, http.MethodGet, tok.URL, "", nil)
	assertStatus(t, page, http.StatusOK)
	if csp := page.Header().Get("Content-Security-Policy"); strings.Contains(csp, "nonce-") || !strings.Contains(csp, "script-src *") {
		t.Errorf("Content-Security-Policy = %q, want the unrestricted policy", csp)
	}
}
