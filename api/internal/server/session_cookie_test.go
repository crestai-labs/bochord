package server

import "testing"

func TestSessionCookieNameHasHostPrefixOverHTTPS(t *testing.T) {
	if got := SessionCookieName("https://docs.example.com"); got != "__Host-bochord_session" {
		t.Fatalf("https: %q", got)
	}
	if got := SessionCookieName("http://localhost:8080"); got != "bochord_session" {
		t.Fatalf("http: %q", got)
	}
}
