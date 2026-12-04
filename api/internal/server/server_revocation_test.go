package server_test

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/razorpay/slashdocs/api/internal/auth"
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

func TestRevokingSessionsLocksOutBrowserCLIAndMCP(t *testing.T) {
	for _, disable := range []bool{false, true} {
		name := "revoke-sessions"
		if disable {
			name = "disable"
		}
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			e := newMCPOAuthTestEnv(t)
			cliToken, cliHash, err := auth.NewBearerToken("slashdocs_cli_")
			if err != nil {
				t.Fatal(err)
			}
			if _, err := e.store.CreateCLICredential(ctx, fixtureUser.ID, "laptop", cliHash); err != nil {
				t.Fatal(err)
			}
			clientID := registeredMCPClientID(t, e, "Revoked client", []string{mcpTestRedirectURI})
			code := approveMCPAuthorization(t, e, clientID, mcpTestRedirectURI, mcpTestVerifier, "revoke")
			exchanged := postMCPToken(t, e, mcpTokenValues(e, code, clientID, mcpTestRedirectURI, mcpTestVerifier))
			assertStatus(t, exchanged, http.StatusOK)
			accessToken := jsonField(t, exchanged.Body.Bytes(), "access_token")
			refreshToken := jsonField(t, exchanged.Body.Bytes(), "refresh_token")
			mcpAuth := auth.MCPAuthenticator{Users: e.store, SessionSecret: oauthTestSigningMaterial, Resource: e.resource}
			credentials := func(headers map[string]string) int {
				return do(t, e.h, http.MethodGet, "/v1/auth/cli/credentials", "", headers).Code
			}
			if got := credentials(map[string]string{"Cookie": e.cookie}); got != http.StatusOK {
				t.Fatalf("browser session before revocation = %d, want 200", got)
			}
			if got := credentials(map[string]string{"Authorization": "Bearer " + cliToken}); got != http.StatusOK {
				t.Fatalf("CLI token before revocation = %d, want 200", got)
			}
			authenticateMCP(t, mcpAuth, accessToken, "")

			if disable {
				_, err = e.store.DisableUser(ctx, fixtureUser.Email)
			} else {
				_, err = e.store.RevokeUserSessions(ctx, fixtureUser.Email)
			}
			if err != nil {
				t.Fatal(err)
			}

			if got := credentials(map[string]string{"Cookie": e.cookie}); got != http.StatusUnauthorized {
				t.Fatalf("browser session after revocation = %d, want 401", got)
			}
			if got := credentials(map[string]string{"Authorization": "Bearer " + cliToken}); got != http.StatusUnauthorized {
				t.Fatalf("CLI token after revocation = %d, want 401", got)
			}
			assertMCPUnauthorized(t, mcpAuth, accessToken, "")
			assertOAuthError(t, postMCPToken(t, e, mcpRefreshTokenValues(e, refreshToken, clientID)), http.StatusBadRequest, "invalid_grant")

			// Other users are unaffected.
			other := auth.NewMCPAccessToken(fixtureOwner.ID, e.resource, oauthTestSigningMaterial, time.Minute)
			authenticateMCP(t, mcpAuth, other, "")
		})
	}
}

// A refresh token stored after the user was disabled, as by a token request
// that raced the operator's command, is refused when redeemed.
func TestMCPRefreshRefusesADisabledUser(t *testing.T) {
	ctx := context.Background()
	e := newMCPOAuthTestEnv(t)
	clientID := registeredMCPClientID(t, e, "Racing client", []string{mcpTestRedirectURI})
	if _, err := e.store.DisableUser(ctx, fixtureUser.Email); err != nil {
		t.Fatal(err)
	}
	refreshToken, refreshHash, err := auth.NewBearerToken("slashdocs_mcp_refresh_")
	if err != nil {
		t.Fatal(err)
	}
	if err := e.stateStore.PutState(ctx, "mcp_refresh:"+refreshHash, auth.LoginState{
		Mode: "mcp_refresh", UserID: fixtureUser.ID, OAuthClientID: clientID, OAuthResource: e.resource,
		OAuthScope: "mcp", ExpiresAt: time.Now().Add(time.Hour),
	}); err != nil {
		t.Fatal(err)
	}
	assertOAuthError(t, postMCPToken(t, e, mcpRefreshTokenValues(e, refreshToken, clientID)), http.StatusBadRequest, "invalid_grant")
}
