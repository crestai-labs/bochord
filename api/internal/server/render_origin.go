package server

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"strings"
)

// A render origin whose hostname starts with the label "*" gives every
// document a hostname of its own: https://*.render.example.com serves the
// document doc_abc from https://d-abc.render.example.com. The browser's
// same-origin policy then keeps documents apart, so a document cannot read
// another document that its reader can open, and documents share no storage.
// A render origin with no "*" is one origin for all documents.
const renderOriginWildcard = "*."

// ErrSharedRenderOrigin marks a render origin that all documents share.
var ErrSharedRenderOrigin = errors.New("all documents share one render origin")

// renderOriginPerDocument reports whether origin has the "*" label.
func renderOriginPerDocument(origin string) bool {
	_, host, ok := strings.Cut(origin, "://")
	return ok && strings.HasPrefix(host, renderOriginWildcard)
}

// ExpandRenderOrigin puts label in place of the "*" label of origin. An
// origin with no "*" label comes back as it is.
func ExpandRenderOrigin(origin, label string) string {
	if !renderOriginPerDocument(origin) {
		return origin
	}
	scheme, host, _ := strings.Cut(origin, "://")
	return scheme + "://" + label + "." + strings.TrimPrefix(host, renderOriginWildcard)
}

// CheckRenderOriginIsolation returns ErrSharedRenderOrigin when origin has no
// "*" label, and an error when the "*" is anywhere but the first label.
func CheckRenderOriginIsolation(origin string) error {
	if strings.Count(origin, "*") == 0 {
		return fmt.Errorf("%w: set SLASHDOCS_RENDER_ORIGIN to a wildcard such as https://*.render.example.com so that each document gets a hostname of its own", ErrSharedRenderOrigin)
	}
	if strings.Count(origin, "*") != 1 || !renderOriginPerDocument(origin) {
		return fmt.Errorf("SLASHDOCS_RENDER_ORIGIN (%q) may hold one \"*\", as the first label of the hostname", origin)
	}
	return nil
}

// renderLabel is the hostname label of a document. Server-made IDs
// (doc_ + lowercase base32) keep their random part, so the hostname names the
// document. Any other ID gets a hash, which is a valid label for any input.
func renderLabel(docID string) string {
	if rest, ok := strings.CutPrefix(docID, "doc_"); ok && rest != "" && len(rest) <= 60 && isLowerAlnum(rest) {
		return "d-" + rest
	}
	sum := sha256.Sum256([]byte(docID))
	return "x-" + hex.EncodeToString(sum[:16])
}

func isLowerAlnum(s string) bool {
	for _, r := range s {
		if (r < 'a' || r > 'z') && (r < '0' || r > '9') {
			return false
		}
	}
	return true
}

// renderOriginFor is the origin that serves the document docID.
func (d dependencies) renderOriginFor(docID string) string {
	return strings.TrimRight(ExpandRenderOrigin(d.renderOrigin, renderLabel(docID)), "/")
}

// servesRender reports whether a render request for docID may be answered on
// host. With no render origin configured every host serves renders.
func (d dependencies) servesRender(host, docID string) bool {
	return d.renderOrigin == "" || hostMatchesOrigin(host, d.renderOriginFor(docID))
}

// matchesRenderOrigin reports whether host is a render hostname: the one
// render hostname, or any hostname that the "*" label covers.
func (d dependencies) matchesRenderOrigin(host string) bool {
	if d.renderOrigin == "" {
		return false
	}
	if !renderOriginPerDocument(d.renderOrigin) {
		return hostMatchesOrigin(host, d.renderOrigin)
	}
	label, _, ok := strings.Cut(host, ".")
	if !ok || label == "" || strings.ContainsAny(label, "*:/[]") {
		return false
	}
	return hostMatchesOrigin(host, ExpandRenderOrigin(d.renderOrigin, label))
}

// appHostMatchesRenderOrigin reports whether the app hostname is one that the
// "*" label of renderOrigin covers. Such a pair would route the app's own
// pages as document renders.
func appHostMatchesRenderOrigin(appOrigin, renderOrigin string) bool {
	u, err := url.Parse(appOrigin)
	if err != nil || u.Host == "" {
		return false
	}
	return dependencies{renderOrigin: renderOrigin}.matchesRenderOrigin(u.Host)
}
