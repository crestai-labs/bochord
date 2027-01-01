package cli

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeFiles(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for name, content := range files {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

func TestInlineHTMLPutsLocalFilesIntoTheDocument(t *testing.T) {
	parent := t.TempDir()
	dir := filepath.Join(parent, "docs")
	writeFiles(t, parent, map[string]string{
		"secret.txt":        "SECRET",
		"docs/style.css":    `@import "css/base.css"; body { background: url(img/dot.png) } a::after { content: "</style>" } .x { background: url(https://cdn.example/x.png) }`,
		"docs/css/base.css": `h1 { background: url("../img/dot.png") }`,
		"docs/img/dot.png":  "PNGDATA",
		"docs/app.js":       `document.title = "</script>";`,
	})
	src := `<!doctype html><html><head><title>T</title>
<link rel="stylesheet" href="style.css" media="screen">
<link rel="stylesheet" href="https://cdn.example/lib.css">
<link rel="icon" href="img/dot.png">
<script src="app.js" defer></script>
</head><body onload="x()">
<p   id="keep" >Unchanged   <b>bytes</b></p>
<img src="img/dot.png" alt="dot"><img src="../secret.txt"><img src="/etc/hosts"><img src="missing.png">
<a href="other.html#s8">other</a> <a href="./sub/../other.html">same</a> <a href="unmapped.html">u</a> <a href="#top">top</a> <a href="https://other.example/page">out</a>
</body></html>`
	got, report, err := inlineHTML([]byte(src), dir, map[string]string{"other.html": "https://docs.example/app/d/doc_abc"})
	if err != nil {
		t.Fatal(err)
	}
	out := string(got)
	dot := "data:image/png;base64," + base64.StdEncoding.EncodeToString([]byte("PNGDATA"))
	for _, want := range []string{
		`<style>@media screen{h1 { background: url("` + dot + `") } body { background: url("` + dot + `") } a::after { content: "<\/style>" } .x { background: url(https://cdn.example/x.png) }}</style>`,
		`<link rel="stylesheet" href="https://cdn.example/lib.css">`,
		`<link rel="icon" href="img/dot.png">`,
		`<script defer="">document.title = "<\/script>";</script>`,
		`<p   id="keep" >Unchanged   <b>bytes</b></p>`,
		`<img src="` + dot + `" alt="dot">`,
		`<img src="../secret.txt">`,
		`<img src="/etc/hosts">`,
		`<a href="https://docs.example/app/d/doc_abc#s8">other</a>`,
		`<a href="https://docs.example/app/d/doc_abc">same</a>`,
		`<a href="unmapped.html">u</a>`,
		`<a href="#top">top</a>`,
	} {
		if !strings.Contains(out, want) {
			t.Errorf("output lacks %s\n%s", want, out)
		}
	}
	if strings.Contains(out, base64.StdEncoding.EncodeToString([]byte("SECRET"))) {
		t.Error("a file outside the directory of the document is in the output")
	}
	if got, want := strings.Join(report.Remote, " "), "https://cdn.example/lib.css https://cdn.example/x.png"; got != want {
		t.Errorf("Remote = %q, want %q", got, want)
	}
	if got, want := strings.Join(report.Skipped, " | "), "../secret.txt: outside the directory of the document | /etc/hosts: an absolute path | missing.png: no such file"; got != want {
		t.Errorf("Skipped = %q, want %q", got, want)
	}
	// One script element and one event handler attribute.
	if report.Scripts != 2 {
		t.Errorf("Scripts = %d, want 2", report.Scripts)
	}
}

func TestInlineHTMLRefusesASymlinkOutOfTheDirectory(t *testing.T) {
	parent := t.TempDir()
	dir := filepath.Join(parent, "docs")
	writeFiles(t, parent, map[string]string{"secret.css": "SECRET{}", "docs/keep": ""})
	if err := os.Symlink(filepath.Join(parent, "secret.css"), filepath.Join(dir, "style.css")); err != nil {
		t.Skip(err)
	}
	got, report, err := inlineHTML([]byte(`<link rel="stylesheet" href="style.css">`), dir, nil)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(got), "SECRET") || len(report.Skipped) != 1 {
		t.Fatalf("output = %s, skipped = %v", got, report.Skipped)
	}
}

func TestInlineCommandWritesTheFileAndWarns(t *testing.T) {
	dir := t.TempDir()
	writeFiles(t, dir, map[string]string{
		"style.css":  "p{color:red}",
		"index.html": `<link rel="stylesheet" href="style.css"><script>1</script><a href="a.html">a</a>`,
		"links.json": `{"a.html": "https://docs.example/app/d/doc_a"}`,
	})
	target := filepath.Join(dir, "out.html")
	var stdout, stderr strings.Builder
	cmd := inlineCmd(&stdout)
	cmd.SetErr(&stderr)
	cmd.SetArgs([]string{filepath.Join(dir, "index.html"), "-o", target, "--links", filepath.Join(dir, "links.json")})
	if err := cmd.Execute(); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(target) //nolint:gosec // G304: target is under t.TempDir.
	if err != nil {
		t.Fatal(err)
	}
	if want := `<style>p{color:red}</style><script>1</script><a href="https://docs.example/app/d/doc_a">a</a>`; string(b) != want {
		t.Errorf("file = %s, want %s", b, want)
	}
	if stdout.Len() != 0 || !strings.Contains(stderr.String(), "Has 1 scripts or event handlers.") {
		t.Errorf("stdout = %q, stderr = %q", stdout.String(), stderr.String())
	}
}
