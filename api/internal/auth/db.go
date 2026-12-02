package auth

import (
	"context"
	"errors"
	"net/http"
	"time"
)

type TokenResolver interface {
	ResolveBearerToken(ctx context.Context, tokenHash string) (Principal, error)
}

// SessionUserResolver resolves the user of a signed browser session or MCP
// access token. It returns ErrNotFound when the user is missing or disabled,
// or when SessionRevoked says the token predates the user's revocation.
// issuedAt is zero for a token signed before the iat claim existed.
type SessionUserResolver interface {
	ResolveSessionUser(ctx context.Context, id string, issuedAt time.Time) (Principal, error)
}

// SessionRevoked reports whether a token issued at issuedAt was revoked by
// setting the user's sessions_valid_after to validAfter. A zero validAfter
// revokes nothing. A zero issuedAt counts as revoked: a token without the iat
// claim was signed before any revocation could be recorded.
//
// iat has a resolution of one second, so a token issued in the same second
// as, but after, a revocation is also rejected.
func SessionRevoked(issuedAt, validAfter time.Time) bool {
	if validAfter.IsZero() {
		return false
	}
	return issuedAt.IsZero() || issuedAt.Before(validAfter)
}

type DBAuthenticator struct {
	Resolver interface {
		TokenResolver
		SessionUserResolver
	}
	SessionSecret string
	// SessionCookieName is the cookie that holds the session. Empty means
	// DefaultSessionCookieName.
	SessionCookieName string
}

// DefaultSessionCookieName is the session cookie of a plain-HTTP deployment.
const DefaultSessionCookieName = "slashdocs_session"

// HostSessionCookieName is the session cookie of an HTTPS deployment. The
// browser takes a __Host- cookie only from the host itself, over HTTPS, with
// no Domain: a page on another subdomain cannot plant one.
const HostSessionCookieName = "__Host-" + DefaultSessionCookieName

func (a DBAuthenticator) Authenticate(r *http.Request) (*Principal, error) {
	if token := BearerFromHeader(r.Header.Get("Authorization")); token != "" {
		p, err := a.Resolver.ResolveBearerToken(r.Context(), HashToken(token))
		if err != nil {
			// Only a genuine "not found" means the credential is invalid.
			// Propagate everything else (e.g. DB outages) as a 500 so real
			// failures are not masked as 401 Unauthorized.
			if errors.Is(err, ErrNotFound) {
				return nil, ErrUnauthorized
			}
			return nil, err
		}
		return &p, nil
	}
	if a.SessionSecret != "" {
		name := a.SessionCookieName
		if name == "" {
			name = DefaultSessionCookieName
		}
		if ck, err := r.Cookie(name); err == nil {
			claims, ok := (SessionCodec{Secret: []byte(a.SessionSecret)}).Verify(ck.Value, audSession)
			if ok {
				p, err := a.Resolver.ResolveSessionUser(r.Context(), claims.Subject, claims.IssuedAt)
				if err != nil {
					// As with bearer auth, only a genuine "not found"
					// means the session is invalid; surface everything
					// else (e.g. DB outages) instead of masking as 401.
					if errors.Is(err, ErrNotFound) {
						return nil, ErrUnauthorized
					}
					return nil, err
				}
				return &p, nil
			}
		}
	}
	return nil, ErrUnauthorized
}
