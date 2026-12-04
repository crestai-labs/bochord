package auth_test

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/razorpay/slashdocs/api/internal/auth"
)

func TestSessionCodecRoundTrip(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	tok := codec.Sign("usr_1")
	uid, ok := codec.VerifySession(tok)
	if !ok || uid != "usr_1" {
		t.Fatalf("VerifySession = (%q, %v), want (\"usr_1\", true)", uid, ok)
	}
}

func TestSessionCodecRejectsWrongSecret(t *testing.T) {
	tok := (auth.SessionCodec{Secret: []byte("secret-a")}).Sign("usr_1")
	if _, ok := (auth.SessionCodec{Secret: []byte("secret-b")}).VerifySession(tok); ok {
		t.Fatal("session signed with a different secret verified")
	}
}

func TestSessionCodecRejectsTamperedToken(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	tok := codec.Sign("usr_1")
	tampered := []byte(tok)
	// Flip a character inside the payload segment (after the "v1." prefix).
	if tampered[4] == 'A' {
		tampered[4] = 'B'
	} else {
		tampered[4] = 'A'
	}
	if _, ok := codec.VerifySession(string(tampered)); ok {
		t.Fatal("tampered session token verified")
	}
}

func TestSessionCodecRejectsMalformedTokens(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	for _, tok := range []string{"", "v1", "v1.only-two", "v2.a.b", "v1.!!!.!!!"} {
		if _, ok := codec.VerifySession(tok); ok {
			t.Fatalf("malformed token %q verified", tok)
		}
	}
}

func TestSessionCodecRejectsExpiredToken(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	tok := codec.SignForAudience("usr_1", "session", -time.Minute)
	if _, ok := codec.VerifySession(tok); ok {
		t.Fatal("expired session token verified")
	}
}

func TestSessionCodecRejectsWrongAudience(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	tok := codec.SignForAudience("ver_1", "render", time.Hour)
	if _, ok := codec.VerifySession(tok); ok {
		t.Fatal("render-audience token accepted as a session")
	}
	uid, ok := codec.VerifyAudience(tok, "render")
	if !ok || uid != "ver_1" {
		t.Fatalf("VerifyAudience(render) = (%q, %v), want (\"ver_1\", true)", uid, ok)
	}
}

func TestSessionCodecReportsIssuedAt(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	before := time.Now().Truncate(time.Second)
	c, ok := codec.Verify(codec.Sign("usr_1"), "session")
	if !ok || c.Subject != "usr_1" {
		t.Fatalf("Verify = (%+v, %v), want usr_1", c, ok)
	}
	if c.IssuedAt.Before(before) || c.IssuedAt.After(time.Now()) {
		t.Fatalf("IssuedAt = %v, want the signing time", c.IssuedAt)
	}
}

func TestSessionCodecAcceptsTokensWithoutIssuedAt(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	// The payload of a session signed before the iat claim existed.
	payload := base64.RawURLEncoding.EncodeToString([]byte(`{"sub":"usr_1","aud":"session","exp":` + strconv.FormatInt(time.Now().Add(time.Hour).Unix(), 10) + `}`))
	mac := hmac.New(sha256.New, codec.Secret)
	mac.Write([]byte(payload))
	tok := "v1." + payload + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	c, ok := codec.Verify(tok, "session")
	if !ok || c.Subject != "usr_1" || !c.IssuedAt.IsZero() {
		t.Fatalf("Verify = (%+v, %v), want usr_1 with a zero IssuedAt", c, ok)
	}
}

func TestSessionRevoked(t *testing.T) {
	revokedAt := time.Date(2026, 12, 1, 12, 0, 0, 500_000_000, time.UTC)
	for _, tc := range []struct {
		name                 string
		issuedAt, validAfter time.Time
		want                 bool
	}{
		{"never revoked", revokedAt.Add(-time.Hour), time.Time{}, false},
		{"never revoked, no iat", time.Time{}, time.Time{}, false},
		{"issued before", revokedAt.Add(-time.Hour), revokedAt, true},
		{"issued after", revokedAt.Add(time.Second), revokedAt, false},
		{"same second", revokedAt.Truncate(time.Second), revokedAt, true},
		{"no iat after a revocation", time.Time{}, revokedAt, true},
	} {
		if got := auth.SessionRevoked(tc.issuedAt, tc.validAfter); got != tc.want {
			t.Errorf("%s: SessionRevoked = %v, want %v", tc.name, got, tc.want)
		}
	}
}

func TestOnlyUserSessionsCarryIssuedAt(t *testing.T) {
	codec := auth.SessionCodec{Secret: []byte("test-secret")}
	mcp := strings.TrimPrefix(auth.NewMCPAccessToken("usr_1", "https://app.example/mcp", "test-secret", time.Hour), auth.MCPAccessTokenPrefix)
	if c, ok := codec.Verify(mcp, "mcp:https://app.example/mcp"); !ok || c.IssuedAt.IsZero() {
		t.Fatalf("MCP access token claims = (%+v, %v), want an IssuedAt", c, ok)
	}
	if c, ok := codec.Verify(codec.SignForAudience("ver_1", "render", time.Hour), "render"); !ok || !c.IssuedAt.IsZero() {
		t.Fatalf("render token claims = (%+v, %v), want no IssuedAt", c, ok)
	}
}
