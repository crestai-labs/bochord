package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"strings"
	"time"
)

const audSession = "session"

type SessionCodec struct{ Secret []byte }

type signedPayload struct {
	Subject   string `json:"sub"`
	Audience  string `json:"aud"`
	ExpiresAt int64  `json:"exp"`
	// IssuedAt lets a user's sessions be revoked. Tokens signed before it
	// existed omit it.
	IssuedAt int64 `json:"iat,omitempty"`
}

// SignedClaims is what a verified token says.
type SignedClaims struct {
	Subject string
	// IssuedAt is zero for a token signed before the iat claim existed.
	IssuedAt time.Time
}

func (s SessionCodec) Sign(userID string) string {
	return s.sign(userID, audSession, 30*24*time.Hour, true)
}

// SignForAudience signs a token without iat. Only user sessions carry iat,
// which revocation checks; other tokens, such as MCP client registrations,
// keep their size.
func (s SessionCodec) SignForAudience(userID, audience string, ttl time.Duration) string {
	return s.sign(userID, audience, ttl, false)
}

func (s SessionCodec) sign(userID, audience string, ttl time.Duration, withIssuedAt bool) string {
	now := time.Now()
	p := signedPayload{Subject: userID, Audience: audience, ExpiresAt: now.Add(ttl).Unix()}
	if withIssuedAt {
		p.IssuedAt = now.Unix()
	}
	payload, _ := json.Marshal(p)
	payloadB64 := base64.RawURLEncoding.EncodeToString(payload)
	mac := hmac.New(sha256.New, s.Secret)
	mac.Write([]byte(payloadB64))
	sig := mac.Sum(nil)
	return "v1." + payloadB64 + "." + base64.RawURLEncoding.EncodeToString(sig)
}
func (s SessionCodec) VerifySession(v string) (string, bool) {
	return s.VerifyAudience(v, audSession)
}

func (s SessionCodec) VerifyAudience(v, audience string) (string, bool) {
	c, ok := s.Verify(v, audience)
	return c.Subject, ok
}

// Verify checks the signature, audience, and expiry of a token and returns
// its claims.
func (s SessionCodec) Verify(v, audience string) (SignedClaims, bool) {
	parts := strings.Split(v, ".")
	if len(parts) != 3 || parts[0] != "v1" {
		return SignedClaims{}, false
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return SignedClaims{}, false
	}
	mac := hmac.New(sha256.New, s.Secret)
	mac.Write([]byte(parts[1]))
	if !hmac.Equal(sig, mac.Sum(nil)) {
		return SignedClaims{}, false
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return SignedClaims{}, false
	}
	var p signedPayload
	if err := json.Unmarshal(payload, &p); err != nil || p.Subject == "" || p.Audience != audience || p.ExpiresAt < time.Now().Unix() {
		return SignedClaims{}, false
	}
	c := SignedClaims{Subject: p.Subject}
	if p.IssuedAt > 0 {
		c.IssuedAt = time.Unix(p.IssuedAt, 0)
	}
	return c, true
}
