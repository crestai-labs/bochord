package server

import (
	"errors"
	"testing"
)

func TestRenderOriginForGivesEachDocumentItsOwnHostname(t *testing.T) {
	d := dependencies{renderOrigin: "https://*.render.example.com"}
	a, b := d.renderOriginFor("doc_egnqxtry2g4tsxjc"), d.renderOriginFor("doc_zdb47qm7gjquxc3d")
	if a != "https://d-egnqxtry2g4tsxjc.render.example.com" {
		t.Fatalf("origin = %q", a)
	}
	if a == b {
		t.Fatalf("two documents share the origin %q", a)
	}
	// An ID that is not a valid hostname label still gets a valid, stable one.
	odd := d.renderOriginFor("doc_Has.Dots/And_Caps")
	if odd != d.renderOriginFor("doc_Has.Dots/And_Caps") || len(odd) != len("https://x-.render.example.com")+32 {
		t.Fatalf("origin of odd ID = %q", odd)
	}
}

func TestRenderOriginForKeepsSharedOrigin(t *testing.T) {
	d := dependencies{renderOrigin: "https://render.example.com/"}
	if got := d.renderOriginFor("doc_abc"); got != "https://render.example.com" {
		t.Fatalf("origin = %q", got)
	}
	if got := (dependencies{}).renderOriginFor("doc_abc"); got != "" {
		t.Fatalf("origin with none configured = %q", got)
	}
}

func TestServesRenderOnlyOnTheDocumentsHostname(t *testing.T) {
	d := dependencies{appOrigin: "https://docs.example.com", renderOrigin: "https://*.render.example.com:8443"}
	for host, want := range map[string]bool{
		"d-abc.render.example.com:8443": true,
		"D-ABC.render.example.com:8443": true,
		"d-xyz.render.example.com:8443": false, // another document's hostname
		"d-abc.render.example.com":      false, // wrong port
		"render.example.com:8443":       false,
		"docs.example.com":              false,
	} {
		if got := d.servesRender(host, "doc_abc"); got != want {
			t.Errorf("servesRender(%q) = %v, want %v", host, got, want)
		}
	}
}

func TestMatchesRenderOrigin(t *testing.T) {
	wild := dependencies{appOrigin: "https://docs.example.com", renderOrigin: "https://*.render.example.com"}
	for host, want := range map[string]bool{
		"d-abc.render.example.com":           true,
		"anything.render.example.com":        true,
		"render.example.com":                 false,
		"a.b.render.example.com":             false,
		"docs.example.com":                   false,
		"d-abc.render.example.com.evil.test": false,
		"":                                   false,
	} {
		if got := wild.matchesRenderOrigin(host); got != want {
			t.Errorf("wildcard matchesRenderOrigin(%q) = %v, want %v", host, got, want)
		}
	}
	shared := dependencies{appOrigin: "https://docs.example.com", renderOrigin: "https://render.example.com"}
	if !shared.matchesRenderOrigin("render.example.com") || shared.matchesRenderOrigin("d-abc.render.example.com") {
		t.Fatal("a shared render origin matches its one hostname only")
	}
}

func TestValidateRenderOriginWildcard(t *testing.T) {
	if err := ValidateRenderOrigin("https://docs.example.com", "https://*.render.example.com"); err != nil {
		t.Fatalf("valid wildcard refused: %v", err)
	}
	for name, render := range map[string]string{
		"star not first label": "https://render.*.example.com",
		"two stars":            "https://*.*.example.com",
		"partial label":        "https://d-*.render.example.com",
		"covers the app":       "https://*.example.com",
	} {
		err := ValidateRenderOrigin("https://docs.example.com", render)
		if err == nil {
			t.Errorf("%s: %q accepted", name, render)
		}
		// The local-development override must not excuse a bad wildcard.
		if errors.Is(err, ErrUnsafeRenderOrigin) {
			t.Errorf("%s: error is the overridable one: %v", name, err)
		}
	}
}

func TestCheckRenderOriginIsolation(t *testing.T) {
	if err := CheckRenderOriginIsolation("https://render.example.com"); !errors.Is(err, ErrSharedRenderOrigin) {
		t.Fatalf("shared origin: err = %v", err)
	}
	if err := CheckRenderOriginIsolation("https://*.render.example.com"); err != nil {
		t.Fatalf("wildcard: err = %v", err)
	}
}
