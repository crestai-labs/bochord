package server_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
	if err := e.store.SetDocumentScriptsAllowed(context.Background(), a.secretDoc, true); err != nil {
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
		{http.MethodGet, "/v1/admin/projects", ""},
		{http.MethodGet, "/v1/admin/projects/" + a.project + "/members", ""},
		{http.MethodPost, "/v1/admin/projects/" + a.project + "/owner", `{"address":"` + fixtureEditor.Email + `"}`},
		{http.MethodGet, "/v1/admin/scripts", ""},
		{http.MethodPost, "/v1/admin/scripts/" + a.secretDoc + "/allow", ""},
		{http.MethodPost, "/v1/admin/scripts/" + a.secretDoc + "/revoke", ""},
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
	if allowed, _ := a.store.DocumentScriptsAllowed(context.Background(), a.secretDoc); !allowed {
		t.Error("scripts were revoked by someone who is not an administrator")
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

// TestAdminListsProjects: the list names shared projects and their members,
// and of My project only its owner and the number of documents.
func TestAdminListsProjects(t *testing.T) {
	a := newAdminEnv(t)
	rr := a.as(fixtureOwner, http.MethodGet, "/v1/projects/personal", "")
	assertStatus(t, rr, http.StatusOK)
	personal := jsonField(t, rr.Body.Bytes(), "id")
	sub := createFolder(t, a.testEnv, `{"title":"Private `+leak+`","parent_folder_id":"`+personal+`"}`, principalHeader(fixtureOwner))
	body, contentType := multipartBody(t, map[string]string{"title": "Diary " + leak, "folder_id": sub}, "file", "doc.html", "<p>"+leak+"</p>")
	assertStatus(t, doRaw(t, a.h, http.MethodPost, "/v1/documents", body, map[string]string{"Content-Type": contentType, "X-Test-Principal": principalHeader(fixtureOwner)}), http.StatusCreated)

	rr = a.as(fixtureAdmin, http.MethodGet, "/v1/admin/projects", "")
	assertStatus(t, rr, http.StatusOK)
	for _, hidden := range []string{leak, repo.PersonalProjectTitle, sub} {
		if strings.Contains(rr.Body.String(), hidden) {
			t.Errorf("the list of projects shows %q: %s", hidden, rr.Body.String())
		}
	}
	var list struct{ Items []repo.AdminProject }
	if err := json.Unmarshal(rr.Body.Bytes(), &list); err != nil {
		t.Fatal(err)
	}
	byID := map[string]repo.AdminProject{}
	for _, p := range list.Items {
		byID[p.ID] = p
	}
	if p := byID[personal]; !p.Personal || p.Title != "" || p.Members != 0 || p.LastUpdated != "" || p.Documents != 1 || p.Owner.ID != fixtureOwner.ID {
		t.Errorf("My project = %+v", p)
	}
	if p := byID[a.project]; p.Personal || p.Title != "Team" || p.Members != 4 || p.Documents != 2 || p.LastUpdated == "" || p.Owner.Email != fixtureOwner.Email || p.Everyone {
		t.Errorf("Team = %+v", p)
	}
	if last := list.Items[len(list.Items)-1]; !last.Personal {
		t.Errorf("My project is not last: %+v", list.Items)
	}

	rr = a.as(fixtureAdmin, http.MethodGet, "/v1/admin/projects/"+a.project+"/members", "")
	assertStatus(t, rr, http.StatusOK)
	var members struct{ Items []repo.AdminMember }
	if err := json.Unmarshal(rr.Body.Bytes(), &members); err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, m := range members.Items {
		got = append(got, m.Principal.Email+"="+string(m.Role))
	}
	want := []string{fixtureOwner.Email + "=owner", fixtureUser.Email + "=admin", fixtureEditor.Email + "=editor", fixtureViewer.Email + "=viewer"}
	if strings.Join(got, " ") != strings.Join(want, " ") {
		t.Errorf("members = %v, want %v", got, want)
	}
	for _, id := range []string{personal, sub, a.secretFolder, "fld_missing"} {
		assertStatus(t, a.as(fixtureAdmin, http.MethodGet, "/v1/admin/projects/"+id+"/members", ""), http.StatusNotFound)
	}
}

// TestAdminTransfersProjectOfStoppedOwner: an administrator gives the
// project of a stopped person to another person, and only that.
func TestAdminTransfersProjectOfStoppedOwner(t *testing.T) {
	a := newAdminEnv(t)
	transfer := func(project, address string) *httptest.ResponseRecorder {
		return a.as(fixtureAdmin, http.MethodPost, "/v1/admin/projects/"+project+"/owner", `{"address":"`+address+`"}`)
	}
	rr := transfer(a.project, fixtureEditor.Email)
	assertStatus(t, rr, http.StatusConflict)
	if !strings.Contains(rr.Body.String(), `"code":"owner_active"`) {
		t.Errorf("body = %s", rr.Body.String())
	}
	rr = a.as(fixtureOwner, http.MethodGet, "/v1/projects/personal", "")
	personal := jsonField(t, rr.Body.Bytes(), "id")

	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/users/"+fixtureOwner.ID+"/disable", ""), http.StatusNoContent)
	assertStatus(t, transfer(personal, fixtureEditor.Email), http.StatusNotFound)
	assertStatus(t, transfer(a.secretFolder, fixtureEditor.Email), http.StatusNotFound)
	assertStatus(t, transfer(a.project, "job@example.bot"), http.StatusBadRequest)
	assertStatus(t, transfer(a.project, "nobody@example.com"), http.StatusBadRequest)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/users/"+fixtureViewer.ID+"/disable", ""), http.StatusNoContent)
	assertStatus(t, transfer(a.project, fixtureViewer.Email), http.StatusBadRequest)

	assertStatus(t, transfer(a.project, fixtureEditor.Email), http.StatusNoContent)
	f, err := a.store.GetFolder(context.Background(), a.project)
	if err != nil || f.Owner.ID != fixtureEditor.ID {
		t.Fatalf("owner = %+v, %v", f.Owner, err)
	}
	// The new owner manages the project; the administrator still reads nothing.
	if role := a.currentRole(fixtureEditor, "/v1/folders/"+a.project+"/access"); role != "owner" {
		t.Errorf("role of the new owner = %q", role)
	}
	if rr := a.as(fixtureAdmin, http.MethodGet, "/v1/folders/"+a.project, ""); rr.Code != http.StatusForbidden && rr.Code != http.StatusNotFound {
		t.Errorf("the administrator opened the project: %d", rr.Code)
	}
	var by string
	if err := a.store.Pool().QueryRow(context.Background(), `SELECT changed_by_id FROM folder_owner_changes WHERE folder_id = $1`, a.project).Scan(&by); err != nil || by != fixtureAdmin.ID {
		t.Errorf("change recorded by %q, %v", by, err)
	}
	actions, err := a.store.ListAdminActions(context.Background(), 1)
	if err != nil || len(actions) != 1 {
		t.Fatal(actions, err)
	}
	if got := actions[0]; got.Action != repo.AdminActionTransferProject || got.TargetID != a.project || got.TargetLabel != "Team" ||
		got.Detail != "from "+fixtureOwner.Email+" to "+fixtureEditor.Email {
		t.Errorf("record = %+v", got)
	}
}

// TestAdminScripts: the list of documents whose scripts run shows the title
// of a document only to an administrator who may read it, and an
// administrator allows the scripts only of such a document.
func TestAdminScripts(t *testing.T) {
	a := newAdminEnv(t)
	list := func() adminScripts {
		rr := a.as(fixtureAdmin, http.MethodGet, "/v1/admin/scripts", "")
		assertStatus(t, rr, http.StatusOK)
		if strings.Contains(rr.Body.String(), leak) {
			t.Errorf("the list of scripts shows a title: %s", rr.Body.String())
		}
		var out adminScripts
		if err := json.Unmarshal(rr.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	got := list()
	if len(got.Items) != 1 {
		t.Fatalf("scripts = %+v", got)
	}
	if s := got.Items[0]; s.DocumentID != a.secretDoc || s.Readable || s.Title != "" || s.ProjectID != a.project || s.ProjectTitle != "Team" || s.Owner.ID != fixtureOwner.ID || s.AllowedAt == "" {
		t.Errorf("script = %+v", s)
	}
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/scripts/"+a.secretDoc+"/allow", ""), http.StatusNotFound)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/scripts/"+a.secretDoc+"/revoke", ""), http.StatusNoContent)
	if allowed, _ := a.store.DocumentScriptsAllowed(context.Background(), a.secretDoc); allowed {
		t.Fatal("scripts still run")
	}
	if got := list(); len(got.Items) != 0 {
		t.Fatalf("scripts after revoke = %+v", got)
	}
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/scripts/doc_missing/revoke", ""), http.StatusNotFound)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/scripts/doc_missing/allow", ""), http.StatusNotFound)

	// A document of the administrator.
	own, _ := a.createDocument("Chart", "<script>1</script>", fixtureAdmin)
	assertStatus(t, a.as(fixtureAdmin, http.MethodPost, "/v1/admin/scripts/"+own+"/allow", ""), http.StatusNoContent)
	got = list()
	if len(got.Items) != 1 || !got.Items[0].Readable || got.Items[0].Title != "Chart" {
		t.Fatalf("scripts = %+v", got)
	}
	actions, err := a.store.ListAdminActions(context.Background(), 10)
	if err != nil || len(actions) != 2 || actions[0].Action != repo.AdminActionAllowScripts || actions[0].TargetLabel != own ||
		actions[1].Action != repo.AdminActionRevokeScripts || actions[1].TargetLabel != a.secretDoc {
		t.Errorf("actions = %+v, %v", actions, err)
	}
}

type adminScripts struct {
	Items       []repo.AdminScript `json:"items"`
	PerDocument bool               `json:"per_document"`
}
