package postgres

import (
	"context"
	"errors"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/repo"
	"github.com/crestai-labs/bochord/api/internal/testdb"
)

// A transfer of a project changes its owner, keeps the one before as an
// editor, drops the grant of the new owner, and is recorded.
func TestTransferProjectIsRecorded(t *testing.T) {
	ctx := context.Background()
	store, err := Connect(ctx, testdb.New(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	from := auth.Principal{Type: auth.PrincipalUser, ID: "usr_from", Email: "from@example.com", Name: "From"}
	to := auth.Principal{Type: auth.PrincipalUser, ID: "usr_to", Email: "to@example.com", Name: "To"}
	for _, p := range []auth.Principal{from, to} {
		if _, err := store.UpsertGoogleUser(ctx, p.ID, p.Email, p.Name, "sub-"+p.ID, ""); err != nil {
			t.Fatal(err)
		}
	}
	project, err := store.CreateFolder(ctx, from, "Team", "")
	if err != nil {
		t.Fatal(err)
	}
	sub, err := store.CreateFolder(ctx, from, "Sub", project.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.CreateGrant(ctx, "folder", project.ID, to, repo.RoleEditor, from); err != nil {
		t.Fatal(err)
	}
	if _, err := store.TransferProject(ctx, sub.ID, from, to, from); !errors.Is(err, repo.ErrNotFound) {
		t.Fatalf("transfer of a subfolder: %v, want not found", err)
	}
	if _, err := store.TransferProject(ctx, project.ID, to, from, to); !errors.Is(err, repo.ErrForbidden) {
		t.Fatalf("transfer by another: %v, want forbidden", err)
	}
	f, err := store.TransferProject(ctx, project.ID, from, to, from)
	if err != nil || f.Owner.ID != to.ID {
		t.Fatalf("transfer = %+v, %v", f, err)
	}
	grants, err := store.ListGrants(ctx, project.ID)
	if err != nil || len(grants) != 1 || grants[0].Principal.ID != from.ID || grants[0].Role != repo.RoleEditor {
		t.Fatalf("grants after = %+v, %v; want from as editor only", grants, err)
	}
	changes, err := store.q.ListFolderOwnerChanges(ctx, project.ID)
	if err != nil || len(changes) != 1 || changes[0].FromID != from.ID || changes[0].ToID != to.ID || changes[0].ChangedByID != from.ID || !changes[0].ChangedAt.Valid {
		t.Fatalf("changes = %+v, %v", changes, err)
	}

	// A title that the new owner has at the top already is a conflict.
	second, err := store.CreateFolder(ctx, from, "Team", "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.TransferProject(ctx, second.ID, from, to, from); !errors.Is(err, repo.ErrConflict) {
		t.Fatalf("transfer of a second Team: %v, want conflict", err)
	}
}
