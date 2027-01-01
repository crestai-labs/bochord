package cli

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"mime"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"golang.org/x/net/html"
)

// maxInlineAsset is the largest file that inlineHTML puts into a document.
const maxInlineAsset = 5 << 20

// inlineReport is what inlineHTML did not, or could not, put into the file.
type inlineReport struct {
	// Remote lists the URLs on other hosts that the document still loads.
	Remote []string
	// Skipped lists the local references left as they were, with the reason.
	Skipped []string
	// Scripts counts script elements and event handler attributes.
	Scripts int
}

// inliner makes one self-contained HTML file. root is the directory that
// local references may not leave: a document from another author must not be
// able to name a file of the person who runs the command.
type inliner struct {
	root   string
	links  map[string]string
	report inlineReport
	remote map[string]bool
}

// inlineHTML returns src with its local stylesheets, images and scripts put
// into the file, and with the links that links names pointed at their new
// URLs. dir is the directory of the HTML file. A key of links is a path
// relative to dir ("pages/a.html"); the fragment of the link is kept.
func inlineHTML(src []byte, dir string, links map[string]string) ([]byte, inlineReport, error) {
	root, err := filepath.Abs(dir)
	if err != nil {
		return nil, inlineReport{}, err
	}
	if resolved, err := filepath.EvalSymlinks(root); err == nil {
		root = resolved
	}
	in := &inliner{root: root, links: links, remote: map[string]bool{}}
	var out bytes.Buffer
	z := html.NewTokenizer(bytes.NewReader(src))
	for {
		tt := z.Next()
		if tt == html.ErrorToken {
			break
		}
		raw := append([]byte(nil), z.Raw()...)
		if tt != html.StartTagToken && tt != html.SelfClosingTagToken {
			out.Write(raw)
			continue
		}
		if replaced, ok := in.startTag(z.Token()); ok {
			out.WriteString(replaced)
			continue
		}
		out.Write(raw)
	}
	for u := range in.remote {
		in.report.Remote = append(in.report.Remote, u)
	}
	sort.Strings(in.report.Remote)
	return out.Bytes(), in.report, nil
}

// startTag returns what replaces the start tag tok, or false when the tag stays
// as it was written.
func (in *inliner) startTag(tok html.Token) (string, bool) {
	for _, a := range tok.Attr {
		if strings.HasPrefix(strings.ToLower(a.Key), "on") {
			in.report.Scripts++
		}
	}
	switch tok.Data {
	case "link":
		if css, ok := in.stylesheet(tok); ok {
			return "<style>" + css + "</style>", true
		}
	case "img":
		if in.dataURLAttr(&tok, "src") {
			return tok.String(), true
		}
	case "script":
		in.report.Scripts++
		if js, ok := in.script(&tok); ok {
			return tok.String() + js, true
		}
	case "a":
		if in.relink(&tok) {
			return tok.String(), true
		}
	}
	return "", false
}

func attrIndex(tok html.Token, key string) int {
	for i, a := range tok.Attr {
		if a.Key == key {
			return i
		}
	}
	return -1
}

var urlScheme = regexp.MustCompile(`^[a-zA-Z][a-zA-Z0-9+.-]*:`)

// local reports whether ref names a file that the document loads from beside
// itself, and returns its path part. A URL on another host is not local, and
// goes into the report.
func (in *inliner) local(ref string) (string, bool) {
	path, ok := localPath(ref)
	if !ok {
		ref = strings.TrimSpace(ref)
		if lower := strings.ToLower(ref); strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") || strings.HasPrefix(ref, "//") {
			in.remote[ref] = true
		}
	}
	return path, ok
}

// localPath returns the path part of ref when ref names a file beside the
// document. URLs with a scheme, protocol-relative URLs and fragments do not.
func localPath(ref string) (string, bool) {
	ref = strings.TrimSpace(ref)
	if ref == "" || strings.HasPrefix(ref, "#") || strings.HasPrefix(ref, "//") || urlScheme.MatchString(ref) {
		return "", false
	}
	path, _, _ := strings.Cut(ref, "#")
	path, _, _ = strings.Cut(path, "?")
	return path, path != ""
}

// read returns the file that ref names, relative to base (a directory under
// root). It refuses a file outside root and a file over maxInlineAsset.
func (in *inliner) read(base, ref string) ([]byte, string, bool) {
	skip := func(reason string) ([]byte, string, bool) {
		in.report.Skipped = append(in.report.Skipped, ref+": "+reason)
		return nil, "", false
	}
	if filepath.IsAbs(ref) || strings.HasPrefix(ref, "/") {
		return skip("an absolute path")
	}
	path := filepath.Join(base, filepath.FromSlash(ref))
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil {
		return skip("no such file")
	}
	if rel, err := filepath.Rel(in.root, resolved); err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return skip("outside the directory of the document")
	}
	info, err := os.Stat(resolved) //nolint:gosec // G703: resolved is checked to be under in.root.
	if err != nil || !info.Mode().IsRegular() {
		return skip("not a file")
	}
	if info.Size() > maxInlineAsset {
		return skip(fmt.Sprintf("over %d MB", maxInlineAsset>>20))
	}
	b, err := os.ReadFile(resolved) //nolint:gosec // G703: resolved is checked to be under in.root.
	if err != nil {
		return skip(err.Error())
	}
	return b, resolved, true
}

func (in *inliner) dataURL(base, ref string) (string, bool) {
	b, path, ok := in.read(base, ref)
	if !ok {
		return "", false
	}
	return "data:" + mediaType(path) + ";base64," + base64.StdEncoding.EncodeToString(b), true
}

func mediaType(path string) string {
	ext := strings.ToLower(filepath.Ext(path))
	switch ext {
	case ".svg":
		return "image/svg+xml"
	case ".woff2":
		return "font/woff2"
	case ".woff":
		return "font/woff"
	case ".ttf":
		return "font/ttf"
	case ".otf":
		return "font/otf"
	case ".webp":
		return "image/webp"
	case ".avif":
		return "image/avif"
	}
	if t := mime.TypeByExtension(ext); t != "" {
		t, _, _ = strings.Cut(t, ";")
		return t
	}
	return "application/octet-stream"
}

func (in *inliner) dataURLAttr(tok *html.Token, key string) bool {
	i := attrIndex(*tok, key)
	if i < 0 {
		return false
	}
	ref, ok := in.local(tok.Attr[i].Val)
	if !ok {
		return false
	}
	u, ok := in.dataURL(in.root, ref)
	if !ok {
		return false
	}
	tok.Attr[i].Val = u
	return true
}

func (in *inliner) stylesheet(tok html.Token) (string, bool) {
	rel, href := attrIndex(tok, "rel"), attrIndex(tok, "href")
	if rel < 0 || href < 0 {
		return "", false
	}
	isStylesheet := false
	for _, word := range strings.Fields(strings.ToLower(tok.Attr[rel].Val)) {
		isStylesheet = isStylesheet || word == "stylesheet"
	}
	if !isStylesheet {
		return "", false
	}
	ref, ok := in.local(tok.Attr[href].Val)
	if !ok {
		return "", false
	}
	css, ok := in.css(in.root, ref, 0)
	if !ok {
		return "", false
	}
	if i := attrIndex(tok, "media"); i >= 0 && strings.TrimSpace(tok.Attr[i].Val) != "" {
		css = "@media " + tok.Attr[i].Val + "{" + css + "}"
	}
	return css, true
}

var (
	cssImport = regexp.MustCompile(`@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?\s*;`)
	cssURL    = regexp.MustCompile(`url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]+))\s*\)`)
)

// css returns the stylesheet that ref names with its local @import rules and
// url() references put into it. The text can go into a style element.
func (in *inliner) css(base, ref string, depth int) (string, bool) {
	b, path, ok := in.read(base, ref)
	if !ok {
		return "", false
	}
	dir := filepath.Dir(path)
	s := string(b)
	if depth < 5 {
		s = cssImport.ReplaceAllStringFunc(s, func(rule string) string {
			target, ok := in.local(cssImport.FindStringSubmatch(rule)[1])
			if !ok {
				return rule
			}
			if inner, ok := in.css(dir, target, depth+1); ok {
				return inner
			}
			return rule
		})
	}
	s = cssURL.ReplaceAllStringFunc(s, func(match string) string {
		m := cssURL.FindStringSubmatch(match)
		target, ok := in.local(m[1] + m[2] + m[3])
		if !ok {
			return match
		}
		if u, ok := in.dataURL(dir, target); ok {
			return `url("` + u + `")`
		}
		return match
	})
	// The text must not end the style element that holds it.
	return regexp.MustCompile(`(?i)</style`).ReplaceAllString(s, `<\/style`), true
}

func (in *inliner) script(tok *html.Token) (string, bool) {
	i := attrIndex(*tok, "src")
	if i < 0 {
		return "", false
	}
	ref, ok := in.local(tok.Attr[i].Val)
	if !ok {
		return "", false
	}
	b, _, ok := in.read(in.root, ref)
	if !ok {
		return "", false
	}
	tok.Attr = append(tok.Attr[:i], tok.Attr[i+1:]...)
	tok.Type = html.StartTagToken
	// The text must not end the script element that holds it.
	return regexp.MustCompile(`(?i)</script`).ReplaceAllString(string(b), `<\/script`), true
}

func (in *inliner) relink(tok *html.Token) bool {
	i := attrIndex(*tok, "href")
	if i < 0 || len(in.links) == 0 {
		return false
	}
	ref, ok := localPath(tok.Attr[i].Val)
	if !ok {
		return false
	}
	to, ok := in.links[filepath.ToSlash(filepath.Clean(filepath.FromSlash(ref)))]
	if !ok {
		return false
	}
	if _, fragment, has := strings.Cut(tok.Attr[i].Val, "#"); has {
		to += "#" + fragment
	}
	tok.Attr[i].Val = to
	return true
}
