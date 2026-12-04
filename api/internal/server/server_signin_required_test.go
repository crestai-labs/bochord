package server_test

import (
	"net/http"
	"testing"
)

// shareWithAnyone gives the "anyone" principal a role on the fixture document.
func (e *testEnv) shareWithAnyone(role string) {
	e.t.Helper()
	rr := do(e.t, e.h, http.MethodPost, "/v1/documents/"+e.doc.ID+"/grants",
		`{"principal":{"type":"anyone"},"role":"`+role+`"}`, map[string]string{
			"Content-Type":     "application/json",
			"X-Test-Principal": principalHeader(fixtureOwner),
		})
	assertStatus(e.t, rr, http.StatusCreated)
}

// "Anyone" means anyone in the org, so every reader must sign in, also for a
// document that anyone can edit.
func TestEveryReadOfADocumentNeedsSignIn(t *testing.T) {
	e := newTestEnv(t)
	e.shareWithAnyone("editor")
	doc := "/v1/documents/" + e.doc.ID
	for _, read := range []struct{ method, path string }{
		{http.MethodGet, doc},
		{http.MethodGet, doc + "/versions"},
		{http.MethodGet, doc + "/changes"},
		{http.MethodGet, doc + "/versions/" + e.ver.ID},
		{http.MethodGet, doc + "/versions/" + e.ver.ID + "/html"},
		{http.MethodPost, doc + "/versions/" + e.ver.ID + "/render-token"},
		{http.MethodPost, doc + "/versions/" + e.ver.ID + "/print-token"},
		{http.MethodGet, doc + "/comments"},
		{http.MethodGet, doc + "/kv"},
		{http.MethodGet, doc + "/kv/events"},
	} {
		t.Run(read.method+" "+read.path, func(t *testing.T) {
			assertStatus(t, do(t, e.h, read.method, read.path, "", nil), http.StatusUnauthorized)
			expired := map[string]string{"Authorization": "Bearer expired"}
			assertStatus(t, do(t, e.h, read.method, read.path, "", expired), http.StatusUnauthorized)
		})
	}
}

// A browser that opens a document without a session goes to the sign-in.
func TestBrowserWithoutASessionGoesToSignIn(t *testing.T) {
	e := newTestEnv(t)
	e.shareWithAnyone("viewer")
	rr := do(t, e.h, http.MethodGet, "/v1/documents/"+e.doc.ID+"/versions/"+e.ver.ID+"/html", "", map[string]string{"Accept": "text/html"})
	assertStatus(t, rr, http.StatusFound)
}

// This server has no group directory, so it refuses a grant to a group.
func TestGrantToAGoogleGroupIsRefused(t *testing.T) {
	e := newTestEnv(t)
	for _, path := range []string{"/v1/documents/" + e.doc.ID + "/grants"} {
		rr := do(t, e.h, http.MethodPost, path,
			`{"principal":{"type":"google_group","id":"groups/platform","email":"platform@example.com"},"role":"viewer"}`,
			map[string]string{"Content-Type": "application/json", "X-Test-Principal": principalHeader(fixtureOwner)})
		assertStatus(t, rr, http.StatusBadRequest)
	}
}
