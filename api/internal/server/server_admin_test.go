package server_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
	"github.com/crestai-labs/bochord/api/internal/server"
)

// fixtureAdmin is the administrator of the deployment in these tests. The
// configuration names them in another case: an email address matches in any
// case.
var fixtureAdmin = auth.Principal{Type: auth.PrincipalUser, ID: "admin_1", Email: "boss@example.com", Name: "Boss"}

const adminEmailsConfig = "Boss@Example.com"

// leak is in the name of every folder below a project, the title of every
// document, the body of every version and every comment that the
// administrator is not a member of. No answer to the administrator may
// carry it.
const leak = "zqleak"

// adminEnv is a project of fixtureOwner that the administrator is not a
// member of: a folder in it, a document in the folder with a comment, and a
// bot of the administrator.
type adminEnv struct {
	projectEnv
	secretFolder, secretDoc, secretVersion, secretComment string
	adminBot                                              repo.ServiceAccount
}

func newAdminEnv(t *testing.T) adminEnv {
	t.Helper()
	e := newConfiguredTestEnv(t, server.Config{Environment: "test", AdminEmails: []string{" ", adminEmailsConfig}})
	e.seedUser(fixtureAdmin)
	a := adminEnv{projectEnv: newProjectEnvOn(t, e)}
	a.secretFolder = createFolder(t, e, `{"title":"Folder `+leak+`","parent_folder_id":"`+a.project+`"}`, principalHeader(fixtureOwner))
	body, contentType := multipartBody(t, map[string]string{"title": "Title " + leak, "folder_id": a.secretFolder}, "file", "doc.html", "<p>Body "+leak+"</p>")
	rr := doRaw(t, e.h, http.MethodPost, "/v1/documents", body, map[string]string{"Content-Type": contentType, "X-Test-Principal": principalHeader(fixtureOwner)})
	assertStatus(t, rr, http.StatusCreated)
	a.secretDoc = jsonField(t, rr.Body.Bytes(), "id")
	a.secretVersion = jsonField(t, rr.Body.Bytes(), "current_version_id")
	rr = a.as(fixtureOwner, http.MethodPost, "/v1/documents/"+a.secretDoc+"/comments", `{"version_id":"`+a.secretVersion+`","body":"Comment `+leak+`","anchor":{"quote":"Body"}}`)
	assertStatus(t, rr, http.StatusCreated)
	a.secretComment = jsonField(t, rr.Body.Bytes(), "id")
	var err error
	if a.adminBot, err = e.store.CreateServiceAccount(context.Background(), fixtureAdmin, "boss-bot"); err != nil {
		t.Fatal(err)
	}
	return a
}

// adminRoutes are every route of the administration, with a body for each.
func (a adminEnv) adminRoutes() [][3]string {
	return [][3]string{
		{http.MethodGet, "/v1/admin/users", ""},
		{http.MethodPost, "/v1/admin/users/" + fixtureUser.ID + "/disable", ""},
		{http.MethodPost, "/v1/admin/users/" + fixtureUser.ID + "/enable", ""},
		{http.MethodGet, "/v1/admin/service-accounts", ""},
		{http.MethodPost, "/v1/admin/service-accounts/" + a.sa.ID + "/disable", ""},
		{http.MethodPost, "/v1/admin/service-accounts/" + a.sa.ID + "/enable", ""},
		{http.MethodGet, "/v1/admin/actions", ""},
	}
}

// TestAdminRoutesRefuseOthers: no one but an administrator reaches the
// administration, not a project admin, not a bot, not even a bot of an
// administrator or one that claims an administrator's email address.
func TestAdminRoutesRefuseOthers(t *testing.T) {
	a := newAdminEnv(t)
	adminBot := auth.Principal{Type: auth.PrincipalServiceAccount, ID: a.adminBot.ID, Email: fixtureAdmin.Email}
	ownerBot := auth.Principal{Type: auth.PrincipalServiceAccount, ID: a.sa.ID}
	// An email address the configuration lists, on a principal of another kind.
	group := auth.Principal{Type: auth.PrincipalGoogleGroup, ID: "grp", Email: fixtureAdmin.Email}
	for _, who := range []auth.Principal{fixtureOwner, fixtureUser, fixtureStranger, adminBot, ownerBot, group} {
		for _, r := range a.adminRoutes() {
			if rr := a.as(who, r[0], r[1], r[2]); rr.Code != http.StatusNotFound {
				t.Errorf("%s:%s %s %s = %d, want 404", who.Type, who.ID, r[0], r[1], rr.Code)
			}
		}
		if rr := a.as(who, http.MethodGet, "/v1/me", ""); strings.Contains(rr.Body.String(), `"admin"`) {
			t.Errorf("/v1/me of %s says admin: %s", who.ID, rr.Body.String())
		}
	}
	rr := do(t, a.h, http.MethodGet, "/v1/admin/users", "", nil)
	assertStatus(t, rr, http.StatusUnauthorized)
	// Nothing changed.
	if sa, _ := a.store.GetServiceAccount(context.Background(), a.sa.ID); sa.Disabled {
		t.Error("a bot was stopped by someone who is not an administrator")
	}
	if rr := a.as(fixtureAdmin, http.MethodGet, "/v1/me", ""); !strings.Contains(rr.Body.String(), `"admin":true`) {
		t.Errorf("/v1/me of the administrator = %s", rr.Body.String())
	}
	for _, r := range a.adminRoutes() {
		if r[0] != http.MethodGet {
			continue
		}
		assertStatus(t, a.as(fixtureAdmin, r[0], r[1], r[2]), http.StatusOK)
	}
}

// TestAdminRemovedFromConfigurationIsNotAdmin: the configuration alone makes
// an administrator. A server whose configuration no longer lists them
// refuses them at once.
func TestAdminRemovedFromConfigurationIsNotAdmin(t *testing.T) {
	a := newAdminEnv(t)
	assertStatus(t, a.as(fixtureAdmin, http.MethodGet, "/v1/admin/users", ""), http.StatusOK)
	for _, emails := range [][]string{nil, {"someone@example.com"}} {
		h := server.New(server.Config{Environment: "test", AdminEmails: emails},
			server.WithRepository(a.store), server.WithAuthenticator(testPrincipalAuth{})).Handler()
		headers := map[string]string{"X-Test-Principal": principalHeader(fixtureAdmin)}
		for _, r := range a.adminRoutes() {
			if rr := do(t, h, r[0], r[1], r[2], headers); rr.Code != http.StatusNotFound {
				t.Errorf("admins %v: %s %s = %d, want 404", emails, r[0], r[1], rr.Code)
			}
		}
		if rr := do(t, h, http.MethodGet, "/v1/me", "", headers); strings.Contains(rr.Body.String(), `"admin"`) {
			t.Errorf("admins %v: /v1/me says admin: %s", emails, rr.Body.String())
		}
	}
}

// TestAdminReadsNothingMore: an administrator reads what they could read as
// anyone else. The routes of documents, folders, comments, versions and
// search treat them as a stranger to the project.
func TestAdminReadsNothingMore(t *testing.T) {
	a := newAdminEnv(t)
	denied := []string{
		"/v1/documents/" + a.secretDoc,
		"/v1/documents/" + a.secretDoc + "/versions",
		"/v1/documents/" + a.secretDoc + "/versions/" + a.secretVersion,
		"/v1/documents/" + a.secretDoc + "/versions/" + a.secretVersion + "/html",
		"/v1/documents/" + a.secretDoc + "/comments",
		"/v1/documents/" + a.secretDoc + "/access",
		"/v1/documents/" + a.secretDoc + "/headings",
		"/v1/folders/" + a.project,
		"/v1/folders/" + a.secretFolder,
		"/v1/folders/" + a.secretFolder + "/documents",
		"/v1/folders/" + a.project + "/access",
		"/v1/folders?folder_id=" + a.secretFolder,
	}
	for _, path := range denied {
		rr := a.as(fixtureAdmin, http.MethodGet, path, "")
		if rr.Code != http.StatusNotFound && rr.Code != http.StatusForbidden {
			t.Errorf("GET %s = %d, want 403 or 404: %s", path, rr.Code, rr.Body.String())
		}
		if strings.Contains(rr.Body.String(), leak) {
			t.Errorf("GET %s shows the content: %s", path, rr.Body.String())
		}
	}
	for _, path := range []string{
		"/v1/projects",
		"/v1/folders",
		"/v1/folders?q=" + leak,
		"/v1/documents",
		"/v1/documents?q=" + leak,
		"/v1/documents?q=" + url.QueryEscape("Body "+leak),
		"/v1/documents/shared",
		"/v1/favorites",
		"/v1/me/inbox",
	} {
		rr := a.as(fixtureAdmin, http.MethodGet, path, "")
		assertStatus(t, rr, http.StatusOK)
		if strings.Contains(rr.Body.String(), leak) || strings.Contains(rr.Body.String(), a.secretDoc) || strings.Contains(rr.Body.String(), a.project) {
			t.Errorf("GET %s shows the project: %s", path, rr.Body.String())
		}
	}
	// Nor does an administrator change what is in it.
	for _, r := range [][3]string{
		{http.MethodPost, "/v1/documents/" + a.secretDoc + "/comments", `{"version_id":"` + a.secretVersion + `","body":"x","anchor":{"quote":"Body"}}`},
		{http.MethodPatch, "/v1/documents/" + a.secretDoc, `{"title":"x"}`},
		{http.MethodPost, "/v1/folders/" + a.project + "/grants", `{"address":"` + fixtureAdmin.Email + `","role":"viewer"}`},
		{http.MethodPost, "/v1/folders/" + a.project + "/owner", `{"address":"` + fixtureAdmin.Email + `"}`},
		{http.MethodDelete, "/v1/documents/" + a.secretDoc + "/comments/" + a.secretComment, ""},
	} {
		if rr := a.as(fixtureAdmin, r[0], r[1], r[2]); rr.Code != http.StatusNotFound && rr.Code != http.StatusForbidden {
			t.Errorf("%s %s = %d, want 403 or 404", r[0], r[1], rr.Code)
		}
	}
	// The administration names people and bots, not what they wrote.
	for _, r := range a.adminRoutes() {
		if r[0] != http.MethodGet {
			continue
		}
		rr := a.as(fixtureAdmin, r[0], r[1], r[2])
		assertStatus(t, rr, http.StatusOK)
		if strings.Contains(rr.Body.String(), leak) {
			t.Errorf("GET %s shows the content: %s", r[1], rr.Body.String())
		}
	}
}

// TestAdminListsUsersAndBots: the lists carry what the administration shows.
func TestAdminListsUsersAndBots(t *testing.T) {
	a := newAdminEnv(t)
	rr := a.as(fixtureAdmin, http.MethodGet, "/v1/admin/users", "")
	assertStatus(t, rr, http.StatusOK)
	var users struct{ Items []repo.AdminUser }
	if err := json.Unmarshal(rr.Body.Bytes(), &users); err != nil {
		t.Fatal(err)
	}
	byID := map[string]repo.AdminUser{}
	for _, u := range users.Items {
		byID[u.ID] = u
	}
	owner, admin := byID[fixtureOwner.ID], byID[fixtureAdmin.ID]
	// The owner has the project of the documents of the fixture, the project
	// of the test, and the bot of the fixture. My project does not count.
	if owner.Email != fixtureOwner.Email || owner.Projects != 2 || owner.ServiceAccounts != 1 || owner.Admin || owner.Disabled {
		t.Errorf("owner = %+v", owner)
	}
	if owner.FirstLoginAt == "" || owner.LastLoginAt == "" {
		t.Errorf("owner has no sign-in: %+v", owner)
	}
	if !admin.Admin || admin.ServiceAccounts != 1 || admin.Projects != 0 {
		t.Errorf("admin = %+v", admin)
	}
	rr = a.as(fixtureAdmin, http.MethodGet, "/v1/admin/service-accounts", "")
	assertStatus(t, rr, http.StatusOK)
	var bots struct{ Items []repo.AdminServiceAccount }
	if err := json.Unmarshal(rr.Body.Bytes(), &bots); err != nil {
		t.Fatal(err)
	}
	if len(bots.Items) != 2 {
		t.Fatalf("bots = %+v", bots.Items)
	}
	for _, b := range bots.Items {
		if b.ID == a.sa.ID && (b.Owner.ID != fixtureOwner.ID || b.Owner.Email != fixtureOwner.Email || b.CreatedAt == "" || b.Disabled) {
			t.Errorf("bot of the owner = %+v", b)
		}
	}
}

// TestAdminStopsAndStartsBot: an administrator stops a bot, and its owner
// cannot start it again. The record names the administrator.
func TestAdminStopsAndStartsBot(t *testing.T) {
	a := newAdminEnv(t)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/service-accounts/"+a.sa.ID+"/disable", ""), http.StatusNoContent)
	sa, err := a.store.GetServiceAccount(context.Background(), a.sa.ID)
	if err != nil || !sa.Disabled || !sa.AdminDisabled {
		t.Fatalf("bot = %+v, %v", sa, err)
	}
	rr := a.as(fixtureOwner, http.MethodPatch, "/v1/service-accounts/"+a.sa.ID, `{"disabled":false}`)
	assertStatus(t, rr, http.StatusForbidden)
	if sa, _ := a.store.GetServiceAccount(context.Background(), a.sa.ID); !sa.Disabled {
		t.Fatal("the owner started a bot that an administrator stopped")
	}
	// The owner still renames it.
	assertStatus(t, a.as(fixtureOwner, http.MethodPatch, "/v1/service-accounts/"+a.sa.ID, `{"name":"renamed","disabled":true}`), http.StatusOK)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/service-accounts/"+a.sa.ID+"/enable", ""), http.StatusNoContent)
	if sa, _ := a.store.GetServiceAccount(context.Background(), a.sa.ID); sa.Disabled || sa.AdminDisabled {
		t.Fatalf("bot after enable = %+v", sa)
	}
	// A bot that its owner stopped, the owner starts again.
	assertStatus(t, a.as(fixtureOwner, http.MethodPatch, "/v1/service-accounts/"+a.sa.ID, `{"disabled":true}`), http.StatusOK)
	assertStatus(t, a.as(fixtureOwner, http.MethodPatch, "/v1/service-accounts/"+a.sa.ID, `{"disabled":false}`), http.StatusOK)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/service-accounts/sa_missing/disable", ""), http.StatusNotFound)

	rr = a.as(fixtureAdmin, http.MethodGet, "/v1/admin/actions", "")
	assertStatus(t, rr, http.StatusOK)
	var log struct{ Items []repo.AdminAction }
	if err := json.Unmarshal(rr.Body.Bytes(), &log); err != nil {
		t.Fatal(err)
	}
	if len(log.Items) != 2 || log.Items[0].Action != repo.AdminActionEnableServiceAccount || log.Items[1].Action != repo.AdminActionDisableServiceAccount {
		t.Fatalf("actions = %+v", log.Items)
	}
	if got := log.Items[1]; got.Actor.ID != fixtureAdmin.ID || got.Actor.Email != fixtureAdmin.Email || got.TargetID != a.sa.ID || got.TargetLabel != "fixture" || got.At == "" {
		t.Errorf("record = %+v", got)
	}
}

// TestAdminStopsUser: a stopped user's session, CLI token and the keys of
// their bots stop working, through the real authenticator. An
// administrator cannot stop themselves. A started user's bots work again.
func TestAdminStopsUser(t *testing.T) {
	ctx := context.Background()
	store := newTestStore(t)
	for _, p := range []auth.Principal{fixtureAdmin, fixtureUser} {
		if _, err := store.UpsertGoogleUser(ctx, p.ID, p.Email, p.Name, "sub-"+p.ID, ""); err != nil {
			t.Fatal(err)
		}
	}
	const origin = "https://app.example"
	cookieName := server.SessionCookieName(origin)
	h := server.New(server.Config{Environment: "test", AppOrigin: origin, SessionSecret: oauthTestSigningMaterial, AdminEmails: []string{adminEmailsConfig}},
		server.WithRepository(store),
		server.WithAuthenticator(auth.DBAuthenticator{Resolver: store, SessionSecret: oauthTestSigningMaterial, SessionCookieName: cookieName}),
		server.WithStateStore(auth.NewPostgresStateStore(store.Pool())),
	).Handler()
	cookie := func(userID string) map[string]string {
		session := (auth.SessionCodec{Secret: []byte(oauthTestSigningMaterial)}).Sign(userID)
		//nolint:gosec // G124: this test-only cookie is injected directly into httptest requests; no network transport is used.
		return map[string]string{"Cookie": (&http.Cookie{Name: cookieName, Value: session}).String(), "Origin": origin}
	}
	bearer := func(token string) map[string]string { return map[string]string{"Authorization": "Bearer " + token} }
	adminSession, userSession := cookie(fixtureAdmin.ID), cookie(fixtureUser.ID)
	bot, err := store.CreateServiceAccount(ctx, fixtureUser, "user-bot")
	if err != nil {
		t.Fatal(err)
	}
	botKey, botHash, err := auth.NewBearerToken(auth.ServiceAccountPrefix)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.CreateServiceAccountKey(ctx, bot.ID, "job", botHash); err != nil {
		t.Fatal(err)
	}
	cliToken, cliHash, err := auth.NewBearerToken("bochord_cli_")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.CreateCLICredential(ctx, fixtureUser.ID, "laptop", cliHash); err != nil {
		t.Fatal(err)
	}
	me := func(headers map[string]string) int { return do(t, h, http.MethodGet, "/v1/me", "", headers).Code }
	for name, headers := range map[string]map[string]string{"session": userSession, "bot key": bearer(botKey), "CLI token": bearer(cliToken)} {
		if got := me(headers); got != http.StatusOK {
			t.Fatalf("%s before = %d", name, got)
		}
	}

	// The bot of an administrator does not reach the administration.
	adminBot, err := store.CreateServiceAccount(ctx, fixtureAdmin, "admin-bot")
	if err != nil {
		t.Fatal(err)
	}
	adminKey, adminHash, err := auth.NewBearerToken(auth.ServiceAccountPrefix)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.CreateServiceAccountKey(ctx, adminBot.ID, "job", adminHash); err != nil {
		t.Fatal(err)
	}
	assertStatus(t, do(t, h, http.MethodGet, "/v1/admin/users", "", bearer(adminKey)), http.StatusNotFound)
	assertStatus(t, do(t, h, http.MethodPost, "/v1/admin/users/"+fixtureUser.ID+"/disable", "", bearer(adminKey)), http.StatusNotFound)
	assertStatus(t, do(t, h, http.MethodGet, "/v1/admin/users", "", adminSession), http.StatusOK)

	assertStatus(t, do(t, h, http.MethodPost, "/v1/admin/users/"+fixtureAdmin.ID+"/disable", "", adminSession), http.StatusBadRequest)
	assertStatus(t, do(t, h, http.MethodPost, "/v1/admin/users/usr_missing/disable", "", adminSession), http.StatusNotFound)
	assertStatus(t, do(t, h, http.MethodPost, "/v1/admin/users/"+fixtureUser.ID+"/disable", "", adminSession), http.StatusNoContent)
	for name, headers := range map[string]map[string]string{"session": userSession, "bot key": bearer(botKey), "CLI token": bearer(cliToken)} {
		if got := me(headers); got != http.StatusUnauthorized {
			t.Errorf("%s of a stopped user = %d, want 401", name, got)
		}
	}
	if got := me(adminSession); got != http.StatusOK {
		t.Errorf("the administrator's session = %d", got)
	}
	// A stopped user does not sign in again.
	if _, err := store.UpsertGoogleUser(ctx, fixtureUser.ID, fixtureUser.Email, fixtureUser.Name, "sub-"+fixtureUser.ID, ""); err == nil {
		t.Error("a stopped user signed in")
	}

	assertStatus(t, do(t, h, http.MethodPost, "/v1/admin/users/"+fixtureUser.ID+"/enable", "", adminSession), http.StatusNoContent)
	if got := me(bearer(botKey)); got != http.StatusOK {
		t.Errorf("bot key of a started user = %d, want 200", got)
	}
	// The ended session and CLI token stay ended.
	if got := me(bearer(cliToken)); got != http.StatusUnauthorized {
		t.Errorf("CLI token after start = %d, want 401", got)
	}
	actions, err := store.ListAdminActions(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(actions) != 2 || actions[0].Action != repo.AdminActionEnableUser || actions[1].Action != repo.AdminActionDisableUser ||
		actions[1].TargetLabel != fixtureUser.Email || actions[1].Actor.Email != fixtureAdmin.Email {
		t.Errorf("actions = %+v", actions)
	}
}
