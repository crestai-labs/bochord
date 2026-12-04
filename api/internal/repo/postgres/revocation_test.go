package postgres_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
	pgrepo "github.com/crestai-labs/bochord/api/internal/repo/postgres"
)

// revocationFixture is a user with a CLI token, a service account key, an
// MCP refresh token, and a pending CLI code, next to a bystander who has the
// same credentials.
type revocationFixture struct {
	store              *pgrepo.Store
	states             *auth.PostgresStateStore
	user, bystander    auth.Principal
	cliHash, saKeyHash string
	bystanderCLIHash   string
}

func newRevocationFixture(t *testing.T) revocationFixture {
	t.Helper()
	ctx := context.Background()
	f := revocationFixture{store: newStore(t)}
	f.states = auth.NewPostgresStateStore(f.store.Pool())
	var err error
	if f.user, err = f.store.UpsertGoogleUser(ctx, "usr_leaver", "leaver@example.com", "Leaver", "sub-leaver", ""); err != nil {
		t.Fatal(err)
	}
	if f.bystander, err = f.store.UpsertGoogleUser(ctx, "usr_stays", "stays@example.com", "Stays", "sub-stays", ""); err != nil {
		t.Fatal(err)
	}
	f.cliHash = auth.HashToken("cli-leaver")
	f.bystanderCLIHash = auth.HashToken("cli-stays")
	if _, err := f.store.CreateCLICredential(ctx, f.user.ID, "laptop", f.cliHash); err != nil {
		t.Fatal(err)
	}
	if _, err := f.store.CreateCLICredential(ctx, f.bystander.ID, "laptop", f.bystanderCLIHash); err != nil {
		t.Fatal(err)
	}
	sa, err := f.store.CreateServiceAccount(ctx, f.user, "leaver-bot")
	if err != nil {
		t.Fatal(err)
	}
	f.saKeyHash = auth.HashToken("sa-leaver")
	if _, err := f.store.CreateServiceAccountKey(ctx, sa.ID, "ci", f.saKeyHash); err != nil {
		t.Fatal(err)
	}
	for _, p := range []auth.Principal{f.user, f.bystander} {
		if err := f.states.PutState(ctx, "mcp_refresh:"+p.ID, auth.LoginState{Mode: "mcp_refresh", UserID: p.ID, ExpiresAt: time.Now().Add(time.Hour)}); err != nil {
			t.Fatal(err)
		}
		if err := f.states.PutCode(ctx, "code-"+p.ID, auth.LoginState{Mode: "cli", UserID: p.ID}); err != nil {
			t.Fatal(err)
		}
	}
	return f
}

func (f revocationFixture) bearerWorks(t *testing.T, hash string) bool {
	t.Helper()
	_, err := f.store.ResolveBearerToken(context.Background(), hash)
	if err != nil && !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("ResolveBearerToken: %v", err)
	}
	return err == nil
}

func (f revocationFixture) sessionWorks(t *testing.T, id string, issuedAt time.Time) bool {
	t.Helper()
	_, err := f.store.ResolveSessionUser(context.Background(), id, issuedAt)
	if err != nil && !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("ResolveSessionUser: %v", err)
	}
	return err == nil
}

// stateKept takes the refresh token and the code of the user and reports
// which are still there.
func (f revocationFixture) statesKept(t *testing.T, userID string) (refresh, code bool) {
	t.Helper()
	ctx := context.Background()
	_, refresh, err := f.states.TakeState(ctx, "mcp_refresh:"+userID)
	if err != nil {
		t.Fatal(err)
	}
	_, code, err = f.states.TakeCode(ctx, "code-"+userID)
	if err != nil {
		t.Fatal(err)
	}
	return refresh, code
}

func TestDisableUserLocksOutEveryCredential(t *testing.T) {
	ctx := context.Background()
	f := newRevocationFixture(t)
	issued := time.Now().Add(-time.Minute)
	if !f.sessionWorks(t, f.user.ID, issued) || !f.bearerWorks(t, f.cliHash) || !f.bearerWorks(t, f.saKeyHash) {
		t.Fatal("credentials do not work before the user is disabled")
	}

	got, err := f.store.DisableUser(ctx, "leaver@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if got != (pgrepo.UserRevocation{CLICredentials: 1, OAuthGrants: 2}) {
		t.Fatalf("revoked = %+v, want 1 CLI credential and 2 OAuth grants", got)
	}
	if f.sessionWorks(t, f.user.ID, time.Now().Add(time.Hour)) {
		t.Fatal("a disabled user's new session still works")
	}
	if f.bearerWorks(t, f.cliHash) {
		t.Fatal("a disabled user's CLI token still works")
	}
	if f.bearerWorks(t, f.saKeyHash) {
		t.Fatal("the key of a service account owned by a disabled user still works")
	}
	if refresh, code := f.statesKept(t, f.user.ID); refresh || code {
		t.Fatalf("refresh token kept = %v, code kept = %v, want both deleted", refresh, code)
	}
	if _, err := f.store.UpsertGoogleUser(ctx, f.user.ID, f.user.Email, f.user.Name, "sub-leaver", ""); !errors.Is(err, repo.ErrUserDisabled) {
		t.Fatalf("sign-in of a disabled user = %v, want ErrUserDisabled", err)
	}

	// Display paths still resolve the disabled user.
	if p, err := f.store.ResolveUser(ctx, f.user.ID); err != nil || p.Name != "Leaver" {
		t.Fatalf("ResolveUser = %+v, %v; want the disabled user", p, err)
	}

	// The bystander keeps everything.
	if !f.sessionWorks(t, f.bystander.ID, issued) || !f.bearerWorks(t, f.bystanderCLIHash) {
		t.Fatal("disabling one user locked out another")
	}
	if refresh, code := f.statesKept(t, f.bystander.ID); !refresh || !code {
		t.Fatalf("bystander refresh token kept = %v, code kept = %v, want both kept", refresh, code)
	}

	// Enabling lets the user sign in again with a new session; the old
	// session and the revoked CLI token stay revoked. The service account
	// key works again, as its owner is active.
	if err := f.store.EnableUser(ctx, "leaver@example.com"); err != nil {
		t.Fatal(err)
	}
	if _, err := f.store.UpsertGoogleUser(ctx, f.user.ID, f.user.Email, f.user.Name, "sub-leaver", ""); err != nil {
		t.Fatalf("sign-in after enable: %v", err)
	}
	if f.sessionWorks(t, f.user.ID, issued) {
		t.Fatal("a session issued before the user was disabled works after enable")
	}
	if !f.sessionWorks(t, f.user.ID, time.Now().Add(time.Second)) {
		t.Fatal("a session issued after enable does not work")
	}
	if f.bearerWorks(t, f.cliHash) {
		t.Fatal("a CLI token revoked by disable works after enable")
	}
	if !f.bearerWorks(t, f.saKeyHash) {
		t.Fatal("the service account key does not work after its owner is enabled")
	}
}

func TestRevokeUserSessionsKeepsTheUserEnabled(t *testing.T) {
	ctx := context.Background()
	f := newRevocationFixture(t)
	issued := time.Now().Add(-time.Minute)

	got, err := f.store.RevokeUserSessions(ctx, "leaver@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if got != (pgrepo.UserRevocation{CLICredentials: 1, OAuthGrants: 2}) {
		t.Fatalf("revoked = %+v, want 1 CLI credential and 2 OAuth grants", got)
	}
	if f.sessionWorks(t, f.user.ID, issued) {
		t.Fatal("a session issued before the revocation still works")
	}
	if f.sessionWorks(t, f.user.ID, time.Time{}) {
		t.Fatal("a session without iat works after a revocation")
	}
	if !f.sessionWorks(t, f.user.ID, time.Now().Add(time.Second)) {
		t.Fatal("a session issued after the revocation does not work")
	}
	if f.bearerWorks(t, f.cliHash) {
		t.Fatal("the CLI token still works")
	}
	if !f.bearerWorks(t, f.saKeyHash) {
		t.Fatal("revoking sessions revoked the service account key")
	}
	if refresh, code := f.statesKept(t, f.user.ID); refresh || code {
		t.Fatalf("refresh token kept = %v, code kept = %v, want both deleted", refresh, code)
	}
	if !f.sessionWorks(t, f.bystander.ID, time.Time{}) {
		t.Fatal("a bystander's session without iat stopped working")
	}
}

func TestUserRevocationRejectsAnUnknownEmail(t *testing.T) {
	ctx := context.Background()
	store := newStore(t)
	if _, err := store.DisableUser(ctx, "nobody@example.com"); !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("DisableUser = %v, want ErrNotFound", err)
	}
	if _, err := store.RevokeUserSessions(ctx, "nobody@example.com"); !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("RevokeUserSessions = %v, want ErrNotFound", err)
	}
	if err := store.EnableUser(ctx, "nobody@example.com"); !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("EnableUser = %v, want ErrNotFound", err)
	}
}

func TestListUserStatuses(t *testing.T) {
	ctx := context.Background()
	f := newRevocationFixture(t)
	if _, err := f.store.DisableUser(ctx, "leaver@example.com"); err != nil {
		t.Fatal(err)
	}
	got, err := f.store.ListUserStatuses(ctx)
	if err != nil {
		t.Fatal(err)
	}
	want := []pgrepo.UserStatus{
		{ID: "usr_leaver", Email: "leaver@example.com", Disabled: true},
		{ID: "usr_stays", Email: "stays@example.com"},
	}
	if len(got) != len(want) || got[0] != want[0] || got[1] != want[1] {
		t.Fatalf("users = %+v, want %+v", got, want)
	}
}

func TestAcceptOwnershipTransferRevokesTheKeys(t *testing.T) {
	ctx := context.Background()
	f := newRevocationFixture(t)
	sas, err := f.store.ListServiceAccounts(ctx, f.user)
	if err != nil || len(sas) != 1 {
		t.Fatalf("service accounts = %+v, %v", sas, err)
	}
	x, err := f.store.CreateOwnershipTransfer(ctx, sas[0].ID, f.user, f.bystander.Email)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.store.AcceptOwnershipTransfer(ctx, x.ID, f.bystander); err != nil {
		t.Fatal(err)
	}
	if f.bearerWorks(t, f.saKeyHash) {
		t.Fatal("the previous owner's key works after the transfer")
	}
	newHash := auth.HashToken("sa-new-owner")
	if _, err := f.store.CreateServiceAccountKey(ctx, sas[0].ID, "new", newHash); err != nil {
		t.Fatal(err)
	}
	if !f.bearerWorks(t, newHash) {
		t.Fatal("a key created by the new owner does not work")
	}
}
