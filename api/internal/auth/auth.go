package auth

import (
	"errors"
	"net/http"
)

type PrincipalType string

const (
	PrincipalUser           PrincipalType = "user"
	PrincipalServiceAccount PrincipalType = "service_account"
	PrincipalGoogleGroup    PrincipalType = "google_group"
	// PrincipalAnyone represents "everyone who can authenticate to this
	// server". The login gate scopes that set to the org's members. It is
	// stored as a grant with an empty principal id.
	PrincipalAnyone PrincipalType = "anyone"
)

type Principal struct {
	Type       PrincipalType `json:"type"`
	ID         string        `json:"id"`
	Email      string        `json:"email,omitempty"`
	Name       string        `json:"name,omitempty"`
	PictureURL string        `json:"picture_url,omitempty"`

	// GoogleGroupIDs is an authorization input for grants to a Google Group.
	// Nothing sets it: this server has no group directory. The queries still
	// take it.
	GoogleGroupIDs []string `json:"-"`
}

type Authenticator interface {
	Authenticate(r *http.Request) (*Principal, error)
}

var ErrUnauthorized = errors.New("unauthorized")

// ErrNotFound is the canonical "principal/record not found" sentinel. The repo
// layer's repo.ErrNotFound wraps this so that lower-level packages (e.g. this
// auth package, which must not import repo to avoid an import cycle) can still
// detect not-found results via errors.Is.
var ErrNotFound = errors.New("not found")
