package server_test

import (
	"context"
	"net/http"
	"testing"

	"github.com/razorpay/slashdocs/api/internal/auth"
	"github.com/razorpay/slashdocs/api/internal/server"
)

func TestOIDCCallbackRejectsADisabledUser(t *testing.T) {
	store := newTestStore(t)
	h := identityTestHandler(t, store, identityTestOIDC(t, identityTestIssuer, "sub-1"), nil)
	assertStatus(t, oidcWebSignIn(t, h), http.StatusFound)
	if _, err := store.DisableUser(context.Background(), "reviewer@acme.com"); err != nil {
		t.Fatal(err)
	}

	rr := oidcWebSignIn(t, h)
	assertStatus(t, rr, http.StatusForbidden)
	assertJSON(t, rr.Body.Bytes(), `{
	  "error": {
	    "code": "forbidden",
	    "message": "this account is disabled; ask the slashdocs administrator to enable it"
	  }
	}`)
	for _, cookie := range rr.Result().Cookies() {
		if cookie.Name == "slashdocs_session" {
			t.Fatal("a disabled user got a session cookie")
		}
	}

	if err := store.EnableUser(context.Background(), "reviewer@acme.com"); err != nil {
		t.Fatal(err)
	}
	assertStatus(t, oidcWebSignIn(t, h), http.StatusFound)
}

func TestRevokingSessionsLocksOutBrowserAndCLI(t *testing.T) {
	for _, disable := range []bool{false, true} {
		name := "revoke-sessions"
		if disable {
			name = "disable"
		}
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			store := newTestStore(t)
			for _, p := range []auth.Principal{fixtureOwner, fixtureUser} {
				if _, err := store.UpsertGoogleUser(ctx, p.ID, p.Email, p.Name, "sub-"+p.ID, ""); err != nil {
					t.Fatalf("seed user %s: %v", p.ID, err)
				}
			}
			const origin = "https://app.example"
			cookieName := server.SessionCookieName(origin)
			h := server.New(server.Config{Environment: "test", AppOrigin: origin, SessionSecret: oauthTestSigningMaterial},
				server.WithRepository(store),
				server.WithAuthenticator(auth.DBAuthenticator{Resolver: store, SessionSecret: oauthTestSigningMaterial, SessionCookieName: cookieName}),
				server.WithStateStore(auth.NewPostgresStateStore(store.Pool())),
			).Handler()
			sessionCookie := func(userID string) string {
				session := (auth.SessionCodec{Secret: []byte(oauthTestSigningMaterial)}).Sign(userID)
				//nolint:gosec // G124: this test-only cookie is injected directly into httptest requests; no network transport is used.
				return (&http.Cookie{Name: cookieName, Value: session}).String()
			}
			cookie, otherCookie := sessionCookie(fixtureUser.ID), sessionCookie(fixtureOwner.ID)
			cliToken, cliHash, err := auth.NewBearerToken("slashdocs_cli_")
			if err != nil {
				t.Fatal(err)
			}
			if _, err := store.CreateCLICredential(ctx, fixtureUser.ID, "laptop", cliHash); err != nil {
				t.Fatal(err)
			}
			credentials := func(headers map[string]string) int {
				return do(t, h, http.MethodGet, "/v1/auth/cli/credentials", "", headers).Code
			}
			if got := credentials(map[string]string{"Cookie": cookie}); got != http.StatusOK {
				t.Fatalf("browser session before revocation = %d, want 200", got)
			}
			if got := credentials(map[string]string{"Authorization": "Bearer " + cliToken}); got != http.StatusOK {
				t.Fatalf("CLI token before revocation = %d, want 200", got)
			}

			if disable {
				_, err = store.DisableUser(ctx, fixtureUser.Email)
			} else {
				_, err = store.RevokeUserSessions(ctx, fixtureUser.Email)
			}
			if err != nil {
				t.Fatal(err)
			}

			if got := credentials(map[string]string{"Cookie": cookie}); got != http.StatusUnauthorized {
				t.Fatalf("browser session after revocation = %d, want 401", got)
			}
			if got := credentials(map[string]string{"Authorization": "Bearer " + cliToken}); got != http.StatusUnauthorized {
				t.Fatalf("CLI token after revocation = %d, want 401", got)
			}

			// Other users are unaffected.
			if got := credentials(map[string]string{"Cookie": otherCookie}); got != http.StatusOK {
				t.Fatalf("another user's session after revocation = %d, want 200", got)
			}
		})
	}
}
