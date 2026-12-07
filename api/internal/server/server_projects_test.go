package server_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// projectEnv is a project of fixtureOwner with an admin, an editor and a
// viewer, a folder in it, and a document in the folder.
type projectEnv struct {
	*testEnv
	project, folder, doc string
	grants               map[string]string // grant id by email
}

func newProjectEnv(t *testing.T) projectEnv {
	t.Helper()
	e := newTestEnv(t)
	owner := principalHeader(fixtureOwner)
	p := projectEnv{testEnv: e, grants: map[string]string{}}
	p.project = createFolder(t, e, `{"title":"Team"}`, owner)
	p.folder = createFolder(t, e, `{"title":"Notes","parent_folder_id":"`+p.project+`"}`, owner)
	for _, g := range []struct {
		who  auth.Principal
		role string
	}{{fixtureUser, "admin"}, {fixtureEditor, "editor"}, {fixtureViewer, "viewer"}} {
		rr := p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.project+"/grants", `{"address":"`+g.who.Email+`","role":"`+g.role+`"}`)
		assertStatus(t, rr, http.StatusCreated)
		p.grants[g.who.Email] = jsonField(t, rr.Body.Bytes(), "id")
	}
	p.doc, _ = e.createDocument("Plan", "<p>plan</p>", fixtureOwner)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.folder+"/documents", `{"document_id":"`+p.doc+`"}`), http.StatusOK)
	return p
}

func (p projectEnv) as(who auth.Principal, method, path, body string) *httptest.ResponseRecorder {
	p.t.Helper()
	headers := map[string]string{"X-Test-Principal": principalHeader(who)}
	if body != "" {
		headers["Content-Type"] = "application/json"
	}
	return do(p.t, p.h, method, path, body, headers)
}

func (p projectEnv) currentRole(who auth.Principal, path string) string {
	p.t.Helper()
	rr := p.as(who, http.MethodGet, path, "")
	assertStatus(p.t, rr, http.StatusOK)
	return jsonField(p.t, rr.Body.Bytes(), "current_role")
}

// Only an admin of a project manages its members and settings. The owner is
// an admin; an editor, a commenter and a viewer are not.
func TestOnlyProjectAdminsManageTheProject(t *testing.T) {
	p := newProjectEnv(t)
	add := func(who auth.Principal) int {
		return p.as(who, http.MethodPost, "/v1/folders/"+p.project+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"viewer"}`).Code
	}
	for _, who := range []auth.Principal{fixtureEditor, fixtureViewer, fixtureStranger} {
		if code := add(who); code != http.StatusForbidden {
			t.Errorf("%s adds a member: %d, want 403", who.ID, code)
		}
		viewerGrant := p.grants[fixtureViewer.Email]
		if code := p.as(who, http.MethodPatch, "/v1/folders/"+p.project+"/grants/"+viewerGrant, `{"role":"editor"}`).Code; code != http.StatusForbidden {
			t.Errorf("%s changes a role: %d, want 403", who.ID, code)
		}
		if code := p.as(who, http.MethodDelete, "/v1/folders/"+p.project+"/grants/"+viewerGrant, "").Code; code != http.StatusForbidden {
			t.Errorf("%s removes a member: %d, want 403", who.ID, code)
		}
		if code := p.as(who, http.MethodPatch, "/v1/folders/"+p.project, `{"title":"Renamed"}`).Code; code != http.StatusForbidden {
			t.Errorf("%s renames the project: %d, want 403", who.ID, code)
		}
		if code := p.as(who, http.MethodDelete, "/v1/folders/"+p.project, "").Code; code != http.StatusForbidden {
			t.Errorf("%s deletes the project: %d, want 403", who.ID, code)
		}
	}
	// An editor cannot make themselves an admin.
	editorGrant := p.grants[fixtureEditor.Email]
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+p.project+"/grants/"+editorGrant, `{"role":"admin"}`), http.StatusForbidden)

	if got := p.currentRole(fixtureOwner, "/v1/folders/"+p.project+"/access"); got != "owner" {
		t.Errorf("owner role = %q", got)
	}
	if got := p.currentRole(fixtureUser, "/v1/folders/"+p.project+"/access"); got != "admin" {
		t.Errorf("admin role = %q", got)
	}
	if got := p.currentRole(fixtureEditor, "/v1/folders/"+p.project+"/access"); got != "editor" {
		t.Errorf("editor role = %q", got)
	}

	// An admin who does not own the project manages it.
	if code := add(fixtureUser); code != http.StatusCreated {
		t.Errorf("admin adds a member: %d, want 201", code)
	}
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+p.project+"/grants/"+editorGrant, `{"role":"admin"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+p.project+"/grants/"+editorGrant, `{"role":"editor"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/folders/"+p.project+"/grants/"+p.grants[fixtureViewer.Email], ""), http.StatusNoContent)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+p.project, `{"title":"Renamed"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/folders/"+p.project, ""), http.StatusNoContent)
	assertStatus(t, p.as(fixtureOwner, http.MethodGet, "/v1/folders/"+p.project, ""), http.StatusNotFound)
}

// A grant is given on a project: a folder in it takes none, and admin is for
// a project only, and for a person or a bot.
func TestGrantsAreGivenOnProjects(t *testing.T) {
	p := newProjectEnv(t)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.folder+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"viewer"}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureUser, http.MethodPost, "/v1/folders/"+p.folder+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"viewer"}`), http.StatusBadRequest)
	// An editor of the project learns nothing more than a 403.
	assertStatus(t, p.as(fixtureEditor, http.MethodPost, "/v1/folders/"+p.folder+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"viewer"}`), http.StatusForbidden)

	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/documents/"+p.doc+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"admin"}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.project+"/grants", `{"principal":{"type":"anyone"},"role":"admin"}`), http.StatusBadRequest)
	rr := p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.project+"/grants", `{"principal":{"type":"anyone"},"role":"viewer"}`)
	assertStatus(t, rr, http.StatusCreated)
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.project+"/grants/"+jsonField(t, rr.Body.Bytes(), "id"), `{"role":"admin"}`), http.StatusBadRequest)

	// A grant on a folder from before projects still works, and the admins
	// of the project may change or remove it, but not to admin.
	legacy, err := p.store.CreateGrant(context.Background(), "folder", p.folder, fixtureAttacker, repo.RoleViewer, fixtureOwner)
	if err != nil {
		t.Fatal(err)
	}
	assertStatus(t, p.as(fixtureAttacker, http.MethodGet, "/v1/documents/"+p.doc, ""), http.StatusOK)
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+p.folder+"/grants/"+legacy.ID, `{"role":"editor"}`), http.StatusForbidden)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+p.folder+"/grants/"+legacy.ID, `{"role":"admin"}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+p.folder+"/grants/"+legacy.ID, `{"role":"commenter"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureEditor, http.MethodDelete, "/v1/folders/"+p.folder+"/grants/"+legacy.ID, ""), http.StatusForbidden)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/folders/"+p.folder+"/grants/"+legacy.ID, ""), http.StatusNoContent)
}

// Admin is for the project itself: on what is inside, an admin has the role
// editor, and manages what others own as its owner would. The owner of a
// folder inside is no admin of the project.
func TestAdminIsAnEditorOfTheContents(t *testing.T) {
	p := newProjectEnv(t)
	if got := p.currentRole(fixtureUser, "/v1/folders/"+p.folder+"/access"); got != "editor" {
		t.Errorf("admin on a folder of the project = %q, want editor", got)
	}
	if got := p.currentRole(fixtureUser, "/v1/documents/"+p.doc+"/access"); got != "editor" {
		t.Errorf("admin on a document of the project = %q, want editor", got)
	}
	// An admin does what an editor does with a document: share it alone.
	rr := p.as(fixtureUser, http.MethodPost, "/v1/documents/"+p.doc+"/grants", `{"address":"`+fixtureCommenter.Email+`","role":"viewer"}`)
	assertStatus(t, rr, http.StatusCreated)

	// The effective access of the document gives the admin editor.
	rr = p.as(fixtureOwner, http.MethodGet, "/v1/documents/"+p.doc+"/access", "")
	assertStatus(t, rr, http.StatusOK)
	var access struct {
		Items []repo.EffectiveAccessItem `json:"items"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &access); err != nil {
		t.Fatal(err)
	}
	for _, item := range access.Items {
		if item.Principal.ID == fixtureUser.ID && item.EffectiveRole != repo.RoleEditor {
			t.Errorf("admin effective role on the document = %q, want editor", item.EffectiveRole)
		}
	}

	// An editor who owns a folder in the project manages no members.
	sub := createFolder(t, p.testEnv, `{"title":"Mine","parent_folder_id":"`+p.project+`"}`, principalHeader(fixtureEditor))
	assertStatus(t, p.as(fixtureEditor, http.MethodPost, "/v1/folders/"+sub+"/grants", `{"address":"`+fixtureAttacker.Email+`","role":"viewer"}`), http.StatusForbidden)

	// An admin manages what others own in the project as its owner would:
	// renames, moves, shares and deletes. An editor does not.
	inSub, _ := p.createDocument("Draft", "<p>draft</p>", fixtureEditor)
	assertStatus(t, p.as(fixtureEditor, http.MethodPost, "/v1/folders/"+sub+"/documents", `{"document_id":"`+inSub+`"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureEditor, http.MethodDelete, "/v1/documents/"+p.doc, ""), http.StatusForbidden)
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/documents/"+p.doc, `{"title":"Mine now"}`), http.StatusForbidden)
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+p.folder, `{"title":"Mine now"}`), http.StatusForbidden)
	assertStatus(t, p.as(fixtureEditor, http.MethodDelete, "/v1/folders/"+p.folder, ""), http.StatusForbidden)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/documents/"+inSub, `{"title":"Renamed"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodPost, "/v1/documents/"+inSub+"/grants", `{"address":"`+fixtureCommenter.Email+`","role":"commenter"}`), http.StatusCreated)
	assertStatus(t, p.as(fixtureUser, http.MethodPost, "/v1/folders/"+p.folder+"/documents", `{"document_id":"`+inSub+`"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodPatch, "/v1/folders/"+sub, `{"title":"Renamed","parent_folder_id":"`+p.folder+`"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/folders/"+sub, ""), http.StatusNoContent)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/documents/"+inSub, ""), http.StatusNoContent)
	assertStatus(t, p.as(fixtureUser, http.MethodDelete, "/v1/documents/"+p.doc, ""), http.StatusNoContent)

	// An admin of one project has nothing in another.
	other := createFolder(t, p.testEnv, `{"title":"Other team"}`, principalHeader(fixtureStranger))
	assertStatus(t, p.as(fixtureUser, http.MethodGet, "/v1/folders/"+other, ""), http.StatusForbidden)
	assertStatus(t, p.as(fixtureUser, http.MethodPost, "/v1/folders/"+other+"/grants", `{"address":"`+fixtureUser.Email+`","role":"viewer"}`), http.StatusForbidden)
}

// A folder stays in the projects: a project does not move into a folder, a
// folder does not move to the top, and a folder that leaves its project needs
// an admin of that project.
func TestFoldersStayInProjects(t *testing.T) {
	p := newProjectEnv(t)
	editor := principalHeader(fixtureEditor)
	other := createFolder(t, p.testEnv, `{"title":"Elsewhere"}`, editor)
	mine := createFolder(t, p.testEnv, `{"title":"Mine","parent_folder_id":"`+p.project+`"}`, editor)

	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+mine, `{"parent_folder_id":null}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+mine, `{"parent_folder_id":"`+other+`"}`), http.StatusForbidden)
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+other, `{"parent_folder_id":"`+p.project+`"}`), http.StatusBadRequest)
	// Within the project, the owner of the folder moves it.
	assertStatus(t, p.as(fixtureEditor, http.MethodPatch, "/v1/folders/"+mine, `{"parent_folder_id":"`+p.folder+`"}`), http.StatusOK)
	// The owner of the project, an admin, takes its own folder elsewhere.
	elsewhere := createFolder(t, p.testEnv, `{"title":"Archive"}`, principalHeader(fixtureOwner))
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.folder, `{"parent_folder_id":"`+elsewhere+`"}`), http.StatusOK)
}

// The ranks of the queries are those of repo.RoleOrder: each grant role on a
// project is the role of the project, and gives at most editor below it.
func TestFolderRolesFollowRoleOrder(t *testing.T) {
	e := newTestEnv(t)
	ctx := context.Background()
	for _, role := range []repo.Role{repo.RoleViewer, repo.RoleCommenter, repo.RoleEditor, repo.RoleAdmin} {
		project, err := e.store.CreateFolder(ctx, fixtureOwner, "P "+string(role), "")
		if err != nil {
			t.Fatal(err)
		}
		sub, err := e.store.CreateFolder(ctx, fixtureOwner, "Sub", project.ID)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := e.store.CreateGrant(ctx, "folder", project.ID, fixtureStranger, role, fixtureOwner); err != nil {
			t.Fatal(err)
		}
		chain, err := e.store.FolderAccessChain(ctx, fixtureStranger, sub.ID)
		if err != nil {
			t.Fatal(err)
		}
		if chain[0].Role != role || chain[1].Role != repo.InheritedRole(role) {
			t.Errorf("%s grant: chain = %+v", role, chain)
		}
		found, err := e.store.SearchFoldersByTitle(ctx, fixtureStranger, "P "+string(role), role, 5)
		if err != nil || len(found) != 1 {
			t.Errorf("%s search = %+v, %v", role, found, err)
		}
	}
	for _, r := range repo.RoleOrder {
		if repo.RoleOfRank(r.Rank()) != r {
			t.Errorf("rank of %s does not give it back", r)
		}
	}
	if !repo.RoleOwner.AtLeast(repo.RoleAdmin) || !repo.RoleAdmin.AtLeast(repo.RoleEditor) || repo.RoleEditor.AtLeast(repo.RoleAdmin) || repo.RoleNone.AtLeast(repo.RoleViewer) {
		t.Error("role order is not viewer < commenter < editor < admin < owner")
	}
}
