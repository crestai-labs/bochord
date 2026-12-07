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

// personalEnv is My project of fixtureOwner with a folder "Secret plans" in
// it, and two documents in the folder: shared, which fixtureStranger may
// view, and hidden, which no one else may.
type personalEnv struct {
	projectEnv
	personal, secret, shared, hidden string
}

func newPersonalEnv(t *testing.T) personalEnv {
	t.Helper()
	p := personalEnv{projectEnv: newProjectEnv(t)}
	rr := p.as(fixtureOwner, http.MethodGet, "/v1/projects/personal", "")
	assertStatus(t, rr, http.StatusOK)
	p.personal = jsonField(t, rr.Body.Bytes(), "id")
	p.secret = createFolder(t, p.testEnv, `{"title":"Secret plans","parent_folder_id":"`+p.personal+`"}`, principalHeader(fixtureOwner))
	p.shared = p.createIn(p.secret, "Shared memo", fixtureOwner)
	p.hidden = p.createIn(p.secret, "Merger target", fixtureOwner)
	rr = p.as(fixtureOwner, http.MethodPost, "/v1/documents/"+p.shared+"/grants", `{"address":"`+fixtureStranger.Email+`","role":"viewer"}`)
	assertStatus(t, rr, http.StatusCreated)
	return p
}

// createIn uploads a document into folder as who and returns its ID.
func (p personalEnv) createIn(folder, title string, who auth.Principal) string {
	p.t.Helper()
	body, contentType := multipartBody(p.t, map[string]string{"title": title, "folder_id": folder}, "file", "doc.html", "<p>"+title+"</p>")
	rr := doRaw(p.t, p.h, http.MethodPost, "/v1/documents", body, map[string]string{
		"Content-Type":     contentType,
		"X-Test-Principal": principalHeader(who),
	})
	assertStatus(p.t, rr, http.StatusCreated)
	return jsonField(p.t, rr.Body.Bytes(), "id")
}

// TestPersonalProjectIsOnePerPerson: My project is made the first time it is
// asked for, and the same one comes back. A bot has none.
func TestPersonalProjectIsOnePerPerson(t *testing.T) {
	p := newPersonalEnv(t)
	rr := p.as(fixtureOwner, http.MethodGet, "/v1/projects/personal", "")
	assertStatus(t, rr, http.StatusOK)
	var f repo.Folder
	if err := json.Unmarshal(rr.Body.Bytes(), &f); err != nil {
		t.Fatal(err)
	}
	if f.ID != p.personal || !f.Personal || f.Title != repo.PersonalProjectTitle || f.Owner.ID != fixtureOwner.ID {
		t.Fatalf("My project = %+v, want %s of the owner", f, p.personal)
	}
	other := p.as(fixtureStranger, http.MethodGet, "/v1/projects/personal", "")
	assertStatus(t, other, http.StatusOK)
	if id := jsonField(t, other.Body.Bytes(), "id"); id == p.personal {
		t.Fatal("two people share My project")
	}
	bot := auth.Principal{Type: auth.PrincipalServiceAccount, ID: p.sa.ID}
	assertStatus(t, p.as(bot, http.MethodGet, "/v1/projects/personal", ""), http.StatusNotFound)
	// The database keeps one for each person.
	if _, err := p.store.PersonalProject(context.Background(), fixtureOwner); err != nil {
		t.Fatal(err)
	}
	// The owner's projects keep their names: a project may be called "My project".
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders", `{"title":"My project"}`), http.StatusCreated)
}

// TestPersonalProjectRefusesMembersAndChanges: My project takes no grant,
// not even from its owner, and is not deleted, given away, renamed or moved.
func TestPersonalProjectRefusesMembersAndChanges(t *testing.T) {
	p := newPersonalEnv(t)
	for _, folder := range []string{p.personal, p.secret} {
		for _, body := range []string{
			`{"address":"` + fixtureStranger.Email + `","role":"viewer"}`,
			`{"address":"` + fixtureStranger.Email + `","role":"admin"}`,
			`{"principal":{"type":"anyone"},"role":"viewer"}`,
		} {
			rr := p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+folder+"/grants", body)
			assertStatus(t, rr, http.StatusForbidden)
		}
	}
	// Under the API, the database refuses a grant too.
	if _, err := p.store.CreateGrant(context.Background(), "folder", p.secret, fixtureStranger, repo.RoleViewer, fixtureOwner); err == nil {
		t.Fatal("the store put a grant in My project")
	}
	assertStatus(t, p.as(fixtureOwner, http.MethodDelete, "/v1/folders/"+p.personal, ""), http.StatusForbidden)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.personal+"/owner", `{"address":"`+fixtureUser.Email+`"}`), http.StatusForbidden)
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.personal, `{"title":"Mine"}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.personal, `{"parent_folder_id":"`+p.project+`"}`), http.StatusBadRequest)
	// A folder does not move between My project and a shared project.
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.secret, `{"parent_folder_id":"`+p.project+`"}`), http.StatusBadRequest)
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+p.folder, `{"parent_folder_id":"`+p.personal+`"}`), http.StatusBadRequest)
	// In My project, folders are made, renamed, moved and deleted.
	inner := createFolder(t, p.testEnv, `{"title":"Drafts","parent_folder_id":"`+p.personal+`"}`, principalHeader(fixtureOwner))
	assertStatus(t, p.as(fixtureOwner, http.MethodPatch, "/v1/folders/"+inner, `{"title":"Old drafts","parent_folder_id":"`+p.secret+`"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureOwner, http.MethodDelete, "/v1/folders/"+inner, ""), http.StatusNoContent)
	// It is still there.
	assertStatus(t, p.as(fixtureOwner, http.MethodGet, "/v1/folders/"+p.personal, ""), http.StatusOK)
}

// TestOthersCannotFindAPersonalProject: My project of another person and
// what is in it are not found, listed, searched or favorited.
func TestOthersCannotFindAPersonalProject(t *testing.T) {
	p := newPersonalEnv(t)
	for _, who := range []auth.Principal{fixtureStranger, fixtureUser, fixtureAttacker, {Type: auth.PrincipalServiceAccount, ID: p.sa.ID}} {
		for _, path := range []string{
			"/v1/folders/" + p.personal,
			"/v1/folders/" + p.secret,
			"/v1/folders?folder_id=" + p.personal,
			"/v1/folders?folder_id=" + p.secret,
			"/v1/folders/" + p.personal + "/access",
			"/v1/folders/" + p.secret + "/documents",
		} {
			if code := p.as(who, http.MethodGet, path, "").Code; code != http.StatusNotFound {
				t.Errorf("%s GET %s: %d, want 404", who.ID, path, code)
			}
		}
		if code := p.as(who, http.MethodPut, "/v1/favorites/folder/"+p.secret, "").Code; code != http.StatusNotFound {
			t.Errorf("%s favorites the folder: %d, want 404", who.ID, code)
		}
		if code := p.as(who, http.MethodPost, "/v1/folders", `{"title":"Inside","parent_folder_id":"`+p.personal+`"}`).Code; code != http.StatusNotFound {
			t.Errorf("%s makes a folder in it: %d, want 404", who.ID, code)
		}
		if code := p.as(who, http.MethodGet, "/v1/documents/"+p.hidden, "").Code; code != http.StatusForbidden && code != http.StatusNotFound {
			t.Errorf("%s opens the hidden document: %d", who.ID, code)
		}
		for _, path := range []string{
			"/v1/projects",
			"/v1/folders",
			"/v1/folders?min_role=viewer",
			"/v1/folders?q=" + url.QueryEscape("Secret"),
			"/v1/folders?q=" + url.QueryEscape("My project"),
			"/v1/documents?q=" + url.QueryEscape("Merger"),
			"/v1/documents?q=" + url.QueryEscape(`in:"Secret plans"`),
			"/v1/documents?q=" + url.QueryEscape("in:"+p.secret),
			"/v1/documents/shared",
			"/v1/favorites",
		} {
			rr := p.as(who, http.MethodGet, path, "")
			assertStatus(t, rr, http.StatusOK)
			for _, secret := range []string{p.personal, p.secret, "Secret plans", p.hidden, "Merger target"} {
				if strings.Contains(rr.Body.String(), secret) {
					t.Errorf("%s GET %s shows %q: %s", who.ID, path, secret, rr.Body.String())
				}
			}
		}
	}
	// Its owner does not see it among the shared projects either.
	rr := p.as(fixtureOwner, http.MethodGet, "/v1/projects", "")
	assertStatus(t, rr, http.StatusOK)
	if strings.Contains(rr.Body.String(), p.personal) {
		t.Errorf("the owner's list of projects shows My project: %s", rr.Body.String())
	}
	rr = p.as(fixtureOwner, http.MethodGet, "/v1/folders", "")
	assertStatus(t, rr, http.StatusOK)
	if strings.Contains(rr.Body.String(), p.personal) {
		t.Errorf("the owner's top folders show My project: %s", rr.Body.String())
	}
	// Its owner finds it to move a document there.
	rr = p.as(fixtureOwner, http.MethodGet, "/v1/folders?min_role=editor", "")
	assertStatus(t, rr, http.StatusOK)
	if !strings.Contains(rr.Body.String(), p.secret) {
		t.Errorf("the owner's move destinations miss My project: %s", rr.Body.String())
	}
}

// TestADocumentSharedFromAPersonalProject: the reader of a document shared
// alone sees it, and nothing of the folders around it.
func TestADocumentSharedFromAPersonalProject(t *testing.T) {
	p := newPersonalEnv(t)
	rr := p.as(fixtureStranger, http.MethodGet, "/v1/documents/"+p.shared, "")
	assertStatus(t, rr, http.StatusOK)
	for _, path := range []string{
		"/v1/documents/" + p.shared,
		"/v1/documents/" + p.shared + "/access",
		"/v1/documents?q=" + url.QueryEscape("Shared memo"),
		"/v1/documents/shared",
	} {
		rr := p.as(fixtureStranger, http.MethodGet, path, "")
		assertStatus(t, rr, http.StatusOK)
		if !strings.Contains(rr.Body.String(), p.shared) && !strings.Contains(rr.Body.String(), "Shared memo") {
			t.Errorf("GET %s misses the shared document: %s", path, rr.Body.String())
		}
		for _, secret := range []string{p.personal, p.secret, "Secret plans", repo.PersonalProjectTitle, p.hidden, "Merger target"} {
			if strings.Contains(rr.Body.String(), secret) {
				t.Errorf("GET %s shows %q: %s", path, secret, rr.Body.String())
			}
		}
	}
	// A search in a folder around it finds nothing: the result would tell
	// that the document is in a folder of that name.
	for _, in := range []string{`in:"Secret plans"`, "in:" + p.secret, `in:"My project"`, "in:" + p.personal} {
		rr := p.as(fixtureStranger, http.MethodGet, "/v1/documents?q="+url.QueryEscape(in), "")
		assertStatus(t, rr, http.StatusOK)
		if strings.Contains(rr.Body.String(), p.shared) {
			t.Errorf("a search %s finds the shared document: %s", in, rr.Body.String())
		}
	}
	// The reader may not move it, as they do not edit it.
	assertStatus(t, p.as(fixtureStranger, http.MethodPost, "/v1/folders/"+p.project+"/documents", `{"document_id":"`+p.shared+`"}`), http.StatusForbidden)
	// The owner sees the folder.
	rr = p.as(fixtureOwner, http.MethodGet, "/v1/documents/"+p.shared, "")
	assertStatus(t, rr, http.StatusOK)
	if got := jsonField(t, rr.Body.Bytes(), "parent_folder_id"); got != p.secret {
		t.Errorf("the owner's parent_folder_id = %q, want %s", got, p.secret)
	}
}

// TestSharedWithMe lists the documents shared with the reader by name, with
// who shared them, but not those that a project of the reader shows, and not
// those shared with everyone.
func TestSharedWithMe(t *testing.T) {
	p := newPersonalEnv(t)
	// In a project that the stranger is not a member of.
	other := p.createIn(p.folder, "Team note", fixtureOwner)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/documents/"+other+"/grants", `{"address":"`+fixtureStranger.Email+`","role":"commenter"}`), http.StatusCreated)
	// Shared with everyone only.
	open := p.createIn(p.personal, "Open note", fixtureOwner)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/documents/"+open+"/grants", `{"principal":{"type":"anyone"},"role":"viewer"}`), http.StatusCreated)
	// In a project that the stranger is a member of.
	member := p.createIn(p.folder, "Member note", fixtureOwner)
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/documents/"+member+"/grants", `{"address":"`+fixtureEditor.Email+`","role":"viewer"}`), http.StatusCreated)

	ids := func(who auth.Principal) []string {
		rr := p.as(who, http.MethodGet, "/v1/documents/shared", "")
		assertStatus(t, rr, http.StatusOK)
		var out struct {
			Items []repo.SharedDocument `json:"items"`
		}
		if err := json.Unmarshal(rr.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, d := range out.Items {
			if d.SharedBy.ID != fixtureOwner.ID || d.SharedBy.Name != fixtureOwner.Name || d.SharedAt == "" || d.Title == "" {
				t.Errorf("shared item %+v lacks who shared it, when, or its title", d)
			}
			got = append(got, d.ID)
		}
		return got
	}
	if got := ids(fixtureStranger); len(got) != 2 || got[0] != other || got[1] != p.shared {
		t.Errorf("the stranger's Shared with me = %v, want [%s %s]", got, other, p.shared)
	}
	// The editor is a member of the project of member, and of the fixture
	// document's grant at the top.
	for _, id := range ids(fixtureEditor) {
		if id == member {
			t.Errorf("Shared with me lists a document of a project of the reader")
		}
	}
	if got := ids(fixtureOwner); len(got) != 0 {
		t.Errorf("the owner's Shared with me = %v, want none", got)
	}
	// A revoked grant takes it away.
	grants, err := p.store.ListGrants(context.Background(), other)
	if err != nil {
		t.Fatal(err)
	}
	for _, g := range grants {
		if g.Principal.ID == fixtureStranger.ID {
			assertStatus(t, p.as(fixtureOwner, http.MethodDelete, "/v1/documents/"+other+"/grants/"+g.ID, ""), http.StatusNoContent)
		}
	}
	if got := ids(fixtureStranger); len(got) != 1 || got[0] != p.shared {
		t.Errorf("after the revoke, Shared with me = %v, want [%s]", got, p.shared)
	}
}

// TestMoveDocumentsInAndOutOfAPersonalProject: a document moves between My
// project and a shared project under the rules of a move, and the members of
// the project see it there.
func TestMoveDocumentsInAndOutOfAPersonalProject(t *testing.T) {
	p := newPersonalEnv(t)
	assertStatus(t, p.as(fixtureViewer, http.MethodGet, "/v1/documents/"+p.hidden, ""), http.StatusForbidden)
	rr := p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.folder+"/documents", `{"document_id":"`+p.hidden+`"}`)
	assertStatus(t, rr, http.StatusOK)
	if !strings.Contains(rr.Body.String(), "may_broaden_access") {
		t.Errorf("the move to a shared project gives no warning: %s", rr.Body.String())
	}
	assertStatus(t, p.as(fixtureViewer, http.MethodGet, "/v1/documents/"+p.hidden, ""), http.StatusOK)
	// An editor of the project does not move it into their own My project:
	// they need editor on the document, and a viewer is not one.
	viewerHome := p.as(fixtureViewer, http.MethodGet, "/v1/projects/personal", "")
	assertStatus(t, viewerHome, http.StatusOK)
	assertStatus(t, p.as(fixtureViewer, http.MethodPost, "/v1/folders/"+jsonField(t, viewerHome.Body.Bytes(), "id")+"/documents", `{"document_id":"`+p.hidden+`"}`), http.StatusForbidden)
	// Back to My project, and the members no longer see it.
	assertStatus(t, p.as(fixtureOwner, http.MethodPost, "/v1/folders/"+p.personal+"/documents", `{"document_id":"`+p.hidden+`"}`), http.StatusOK)
	assertStatus(t, p.as(fixtureViewer, http.MethodGet, "/v1/documents/"+p.hidden, ""), http.StatusForbidden)
	// No one else puts a document in My project of another.
	mine := p.createIn(p.project, "Editor's", fixtureEditor)
	if code := p.as(fixtureEditor, http.MethodPost, "/v1/folders/"+p.personal+"/documents", `{"document_id":"`+mine+`"}`).Code; code != http.StatusNotFound {
		t.Errorf("an editor moves a document into My project of another: %d, want 404", code)
	}
}

// TestBotsDoNotWriteToTheirOwnersPersonalProject: the bot of a person is
// another principal, with no access to My project of the person.
func TestBotsDoNotWriteToTheirOwnersPersonalProject(t *testing.T) {
	p := newPersonalEnv(t)
	bot := auth.Principal{Type: auth.PrincipalServiceAccount, ID: p.sa.ID}
	body, contentType := multipartBody(t, map[string]string{"title": "bot", "folder_id": p.personal}, "file", "doc.html", "<p>bot</p>")
	rr := doRaw(t, p.h, http.MethodPost, "/v1/documents", body, map[string]string{
		"Content-Type":     contentType,
		"X-Test-Principal": principalHeader(bot),
	})
	assertStatus(t, rr, http.StatusNotFound)
	assertStatus(t, p.as(bot, http.MethodGet, "/v1/documents/"+p.hidden, ""), http.StatusForbidden)
}

// TestPersonalProjectSkipsTheDefaultSharing: a server that shares each new
// document with everyone does not share what is put in My project. The
// uploader may still ask for it.
func TestPersonalProjectSkipsTheDefaultSharing(t *testing.T) {
	e := newConfiguredTestEnv(t, server.Config{Environment: "test", DefaultDocPermission: repo.RoleViewer})
	rr := do(t, e.h, http.MethodGet, "/v1/projects/personal", "", map[string]string{"X-Test-Principal": principalHeader(fixtureOwner)})
	assertStatus(t, rr, http.StatusOK)
	personal := jsonField(t, rr.Body.Bytes(), "id")
	upload := func(folder string, fields map[string]string) string {
		fields["title"], fields["folder_id"] = "doc", folder
		body, contentType := multipartBody(t, fields, "file", "doc.html", "<p>doc</p>")
		rr := doRaw(t, e.h, http.MethodPost, "/v1/documents", body, map[string]string{
			"Content-Type":     contentType,
			"X-Test-Principal": principalHeader(fixtureOwner),
		})
		assertStatus(t, rr, http.StatusCreated)
		return rr.Body.String()
	}
	if got := upload(personal, map[string]string{}); strings.Contains(got, "default_grant") {
		t.Errorf("a document in My project got the default sharing: %s", got)
	}
	if got := upload(personal, map[string]string{"default_permission": "viewer"}); !strings.Contains(got, "default_grant") {
		t.Errorf("an asked-for sharing in My project was dropped: %s", got)
	}
	if got := upload(e.project(fixtureOwner), map[string]string{}); !strings.Contains(got, "default_grant") {
		t.Errorf("a document in a project lost the default sharing: %s", got)
	}
}
