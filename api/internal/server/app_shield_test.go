package server

import "testing"

func TestIsAppOnlyHost(t *testing.T) {
	d := dependencies{appOrigin: "https://docs.example.com", renderOrigin: "https://*.render.example.com"}
	if !d.isAppOnlyHost("docs.example.com") || d.isAppOnlyHost("d-abc.render.example.com") {
		t.Fatal("the shield goes on the app hostname and not on render hostnames")
	}
	sameHost := dependencies{appOrigin: "http://localhost:8080", renderOrigin: "http://localhost:8080"}
	if sameHost.isAppOnlyHost("localhost:8080") {
		t.Fatal("with one hostname for both, the app frames its renders: no shield")
	}
	if (dependencies{}).isAppOnlyHost("docs.example.com") {
		t.Fatal("no origins configured: no shield")
	}
}
