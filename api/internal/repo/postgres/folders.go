package postgres

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/crestai-labs/bochord/api/internal/auth"
	dbsqlc "github.com/crestai-labs/bochord/api/internal/db/sqlc"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// folderTreeLockID keys the advisory lock that serializes folder-structure
// mutations. Cycle and depth invariants are check-then-write and cannot be
// expressed as database constraints, so every transaction that reshapes the
// tree takes this transaction-scoped lock first (see AcquireFolderTreeLock in
// queries/folders.sql).
const folderTreeLockID int64 = 0x6169646f63735f66 // "bochord_f"

// inheritedRank is the rank of the most that a role on a folder gives below
// it (repo.InheritedRole).
var inheritedRank = int32(repo.RoleEditor.Rank())

// folderMaxDepth is the deepest folder nesting the product allows.
const folderMaxDepth = 15

// FolderAccessChain returns the folder's ancestor chain (root first, the
// folder itself last) together with the principal's effective role at each
// level, resolved in a single query. It returns repo.ErrNotFound when the
// folder does not exist; a chain entry's role is repo.RoleNone when the
// principal has no access at that level.
func (s *Store) FolderAccessChain(ctx context.Context, p auth.Principal, folderID string) ([]repo.FolderAccess, error) {
	rows, err := s.q.ListFolderAccessChain(ctx, dbsqlc.ListFolderAccessChainParams{
		FolderID:       folderID,
		PrincipalType:  string(p.Type),
		PrincipalID:    p.ID,
		GoogleGroupIds: p.GoogleGroupIDs,
		RoleOrder:      repo.RoleOrderText(),
		InheritedRank:  inheritedRank,
	})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, repo.ErrNotFound
	}
	out := make([]repo.FolderAccess, 0, len(rows))
	for _, r := range rows {
		role := repo.RoleOfRank(int(r.GrantRank))
		if r.IsOwner {
			role = repo.MaxRole(role, repo.RoleOwner)
		}
		out = append(out, repo.FolderAccess{ID: r.ID, Title: r.Title, Role: role, Personal: r.Personal})
	}
	return out, nil
}

func (s *Store) RoleForFolder(ctx context.Context, p auth.Principal, folderID string) (repo.Role, error) {
	chain, err := s.FolderAccessChain(ctx, p, folderID)
	if errors.Is(err, repo.ErrNotFound) {
		// A missing folder and an unshared one are the same permission
		// verdict (RoleNone), not an error; errors are reserved for lookup
		// faults so callers can map them to a 500 rather than a 403.
		return repo.RoleNone, nil
	}
	if err != nil {
		return "", err
	}
	return chain[len(chain)-1].Role, nil
}

func (s *Store) CreateFolder(ctx context.Context, owner auth.Principal, title, parent string) (repo.Folder, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return repo.Folder{}, err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	if parent != "" {
		// The depth check below is check-then-insert; serialize with other
		// tree mutations so a concurrent re-parent cannot invalidate it.
		if err := q.AcquireFolderTreeLock(ctx, folderTreeLockID); err != nil {
			return repo.Folder{}, err
		}
		depth, err := q.GetFolderDepth(ctx, parent)
		if err != nil {
			return repo.Folder{}, err
		}
		if int(depth)+1 > folderMaxDepth {
			return repo.Folder{}, repo.ErrConflict
		}
	}
	id := newID("fld")
	if err := q.InsertFolder(ctx, dbsqlc.InsertFolderParams{ID: id, Title: title, OwnerType: string(owner.Type), OwnerID: owner.ID, ParentFolderID: parent}); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) {
			switch pgErr.Code {
			case "23505": // sibling title uniqueness
				return repo.Folder{}, repo.ErrConflict
			case "23503": // parent folder does not exist
				return repo.Folder{}, repo.ErrNotFound
			}
		}
		return repo.Folder{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return repo.Folder{}, err
	}
	return repo.Folder{ID: id, Title: title, Owner: owner, ParentFolderID: parent}, nil
}

func (s *Store) GetFolder(ctx context.Context, id string) (repo.Folder, error) {
	return s.getFolder(ctx, s.q, id)
}

// getFolder loads a folder with its ancestor breadcrumbs via q, which may be
// transaction-scoped.
func (s *Store) getFolder(ctx context.Context, q *dbsqlc.Queries, id string) (repo.Folder, error) {
	r, err := q.GetFolder(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.Folder{}, repo.ErrNotFound
	}
	if err != nil {
		return repo.Folder{}, err
	}
	f := repo.Folder{
		ID:             r.ID,
		Title:          r.Title,
		ParentFolderID: r.ParentFolderID,
		Personal:       r.Personal,
		Owner:          auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail},
	}
	if f.Ancestors, err = ancestors(ctx, q, f.ParentFolderID); err != nil {
		return repo.Folder{}, err
	}
	return f, nil
}

// ancestors gives the breadcrumbs of a folder in the folder parent, root
// first. A folder at the top level has none.
func ancestors(ctx context.Context, q *dbsqlc.Queries, parent string) ([]repo.FolderBreadcrumb, error) {
	if parent == "" {
		return nil, nil
	}
	anc, err := q.ListFolderAncestors(ctx, dbsqlc.ListFolderAncestorsParams{
		FolderID: parent,
		MaxDepth: folderMaxDepth,
	})
	if err != nil {
		return nil, err
	}
	out := make([]repo.FolderBreadcrumb, 0, len(anc))
	for _, a := range anc {
		out = append(out, repo.FolderBreadcrumb{ID: a.ID, Title: a.Title})
	}
	return out, nil
}

func (s *Store) UpdateFolder(ctx context.Context, id, title string, parent *string) (repo.Folder, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return repo.Folder{}, err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	if parent != nil {
		// Re-parenting validates the cycle and depth invariants before
		// writing; serialize with other tree mutations so concurrent moves
		// cannot interleave between check and write.
		if err := q.AcquireFolderTreeLock(ctx, folderTreeLockID); err != nil {
			return repo.Folder{}, err
		}
	}
	f, err := s.getFolder(ctx, q, id)
	if err != nil {
		return f, err
	}
	var updateErr error
	switch {
	case title != "" && parent != nil:
		if err := s.validateFolderParent(ctx, q, id, *parent); err != nil {
			return repo.Folder{}, err
		}
		updateErr = q.UpdateFolderTitleAndParent(ctx, dbsqlc.UpdateFolderTitleAndParentParams{
			ID: id, Title: title, ParentFolderID: *parent,
		})
	case title != "":
		updateErr = q.UpdateFolderTitle(ctx, dbsqlc.UpdateFolderTitleParams{ID: id, Title: title})
	case parent != nil:
		if err := s.validateFolderParent(ctx, q, id, *parent); err != nil {
			return repo.Folder{}, err
		}
		updateErr = q.UpdateFolderParent(ctx, dbsqlc.UpdateFolderParentParams{ID: id, ParentFolderID: *parent})
	}
	if updateErr != nil {
		var pgErr *pgconn.PgError
		if errors.As(updateErr, &pgErr) && pgErr.Code == "23505" {
			return repo.Folder{}, repo.ErrConflict
		}
		return repo.Folder{}, updateErr
	}
	if err := tx.Commit(ctx); err != nil {
		return repo.Folder{}, err
	}
	return s.GetFolder(ctx, id)
}

func (s *Store) validateFolderParent(ctx context.Context, q *dbsqlc.Queries, id, destination string) error {
	if destination == id {
		return repo.ErrConflict
	}
	if destination == "" {
		return nil
	}
	if _, err := s.getFolder(ctx, q, destination); err != nil {
		return err
	}
	isCycle, err := q.IsFolderAncestorOf(ctx, dbsqlc.IsFolderAncestorOfParams{StartID: destination, FolderID: id})
	if err != nil {
		return err
	}
	if isCycle {
		return repo.ErrConflict
	}
	parentDepth, err := q.GetFolderDepth(ctx, destination)
	if err != nil {
		return err
	}
	subtreeHeight, err := q.GetFolderSubtreeHeight(ctx, id)
	if err != nil {
		return err
	}
	if int(parentDepth)+int(subtreeHeight) > folderMaxDepth {
		return repo.ErrConflict
	}
	return nil
}

func (s *Store) DeleteFolder(ctx context.Context, id string, p auth.Principal) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	// Deleting a subtree reshapes the tree; serialize with concurrent moves so
	// a folder cannot be re-parented into the subtree while it is deleted.
	if err := q.AcquireFolderTreeLock(ctx, folderTreeLockID); err != nil {
		return err
	}
	own, err := q.GetFolderOwnership(ctx, dbsqlc.GetFolderOwnershipParams{FolderID: id, OwnerType: string(p.Type), OwnerID: p.ID})
	if err != nil {
		return err
	}
	if !own.FolderExists {
		return repo.ErrNotFound
	}
	if !own.IsOwner {
		return repo.ErrForbidden
	}
	f, err := s.getFolder(ctx, q, id)
	if err != nil {
		return err
	}
	if f.ParentFolderID == "" {
		return deleteProject(ctx, tx, q, id)
	}
	// A delete keeps what others own below the folder, and every document,
	// in the folder above it: the project keeps them.
	orphans, err := q.ListFolderSubtreeOrphans(ctx, dbsqlc.ListFolderSubtreeOrphansParams{FolderID: id, OwnerType: string(p.Type), OwnerID: p.ID})
	if err != nil {
		return err
	}
	for _, o := range orphans {
		if err := moveOrphanTo(ctx, q, o, f.ParentFolderID); err != nil {
			return err
		}
	}
	if err := q.MoveFolderSubtreeDocuments(ctx, dbsqlc.MoveFolderSubtreeDocumentsParams{FolderID: id, OwnerType: string(p.Type), OwnerID: p.ID, ParentFolderID: f.ParentFolderID}); err != nil {
		return err
	}
	deleted, err := q.DeleteFolderSubtree(ctx, dbsqlc.DeleteFolderSubtreeParams{FolderID: id, OwnerType: string(p.Type), OwnerID: p.ID})
	if err != nil {
		return err
	}
	if deleted == 0 {
		return repo.ErrNotFound
	}
	return tx.Commit(ctx)
}

// deleteProject deletes a project and every folder in it. A project that
// holds documents is not deleted: they would leave the projects.
func deleteProject(ctx context.Context, tx pgx.Tx, q *dbsqlc.Queries, id string) error {
	docs, err := q.CountFolderTreeDocuments(ctx, id)
	if err != nil {
		return err
	}
	if docs > 0 {
		return repo.ErrFolderNotEmpty
	}
	deleted, err := q.DeleteFolderTree(ctx, id)
	if err != nil {
		return err
	}
	if deleted == 0 {
		return repo.ErrNotFound
	}
	return tx.Commit(ctx)
}

// moveOrphanTo moves a folder that a folder delete keeps into parent. Titles
// are unique among siblings, so it adds " (2)", " (3)", and so on to the
// title when parent has a folder with that title.
func moveOrphanTo(ctx context.Context, q *dbsqlc.Queries, o dbsqlc.ListFolderSubtreeOrphansRow, parent string) error {
	title := o.Title
	for n := 2; ; n++ {
		taken, err := q.ChildFolderTitleTaken(ctx, dbsqlc.ChildFolderTitleTakenParams{ParentFolderID: parent, Title: title})
		if err != nil {
			return err
		}
		if !taken {
			return q.UpdateFolderTitleAndParent(ctx, dbsqlc.UpdateFolderTitleAndParentParams{ID: o.ID, Title: title, ParentFolderID: parent})
		}
		title = fmt.Sprintf("%s (%d)", o.Title, n)
	}
}

func (s *Store) ListFolder(ctx context.Context, p auth.Principal, folderID, path string) ([]repo.FolderEntry, bool, *repo.Folder, error) {
	parent, err := s.resolveFolderPath(ctx, p, folderID, path)
	if err != nil {
		return nil, false, nil, err
	}

	out := []repo.FolderEntry{}
	isRoot := parent == ""
	if isRoot {
		rows, err := s.q.ListRootFolderEntries(ctx, dbsqlc.ListRootFolderEntriesParams{PrincipalType: string(p.Type), PrincipalID: p.ID, GoogleGroupIds: p.GoogleGroupIDs})
		if err != nil {
			return nil, false, nil, err
		}
		for _, r := range rows {
			if len(out) == 50 {
				break
			}
			f := repo.Folder{ID: r.ID, Title: r.Title, ParentFolderID: r.ParentFolderID, Owner: auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail}}
			out = append(out, repo.FolderEntry{Type: "folder", Folder: &f, LastActive: r.LastActive.Time.Format(time.RFC3339)})
		}
	} else {
		rows, err := s.q.ListChildFolders(ctx, parent)
		if err != nil {
			return nil, false, nil, err
		}
		for _, r := range rows {
			if len(out) == 50 {
				break
			}
			f := repo.Folder{ID: r.ID, Title: r.Title, ParentFolderID: r.ParentFolderID, Owner: auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail}}
			out = append(out, repo.FolderEntry{Type: "folder", Folder: &f, LastActive: r.UpdatedAt.Time.Format(time.RFC3339)})
		}
	}
	hasMore := len(out) == 50

	var cur *repo.Folder
	if parent != "" {
		docs, err := s.q.ListFolderDocuments(ctx, parent)
		if err != nil {
			return nil, false, nil, err
		}
		for _, r := range docs {
			d := docFromFolderListing(r)
			out = append(out, repo.FolderEntry{Type: "document", Document: &d, LastActive: d.UpdatedAt})
		}
		f, err := s.GetFolder(ctx, parent)
		if err != nil {
			return nil, false, nil, err
		}
		cur = &f
	}
	return out, hasMore, cur, nil
}

// resolveFolderPath turns an optional slash-separated title path into a folder
// id, starting from folderID (or the principal's root when empty).
func (s *Store) resolveFolderPath(ctx context.Context, p auth.Principal, folderID, path string) (string, error) {
	parent := folderID
	if path == "" || path == "/" {
		return parent, nil
	}
	for i, part := range strings.Split(strings.Trim(path, "/"), "/") {
		if i == 0 && parent == "" {
			rows, err := s.q.FindRootFoldersByTitle(ctx, dbsqlc.FindRootFoldersByTitleParams{Title: part, PrincipalType: string(p.Type), PrincipalID: p.ID, GoogleGroupIds: p.GoogleGroupIDs})
			if err != nil {
				return "", err
			}
			if len(rows) == 0 {
				return "", repo.ErrNotFound
			}
			if len(rows) > 1 {
				candidates := make([]repo.Folder, 0, len(rows))
				for _, r := range rows {
					candidates = append(candidates, repo.Folder{ID: r.ID, Title: r.Title, Owner: auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail}})
				}
				return "", &repo.AmbiguousPathError{Segment: part, Candidates: candidates}
			}
			parent = rows[0].ID
			continue
		}
		id, err := s.q.FindChildFolderIDByTitle(ctx, dbsqlc.FindChildFolderIDByTitleParams{ParentFolderID: parent, Title: part})
		if errors.Is(err, pgx.ErrNoRows) {
			return "", repo.ErrNotFound
		}
		if err != nil {
			return "", err
		}
		parent = id
	}
	return parent, nil
}

func (s *Store) SearchFoldersByTitle(ctx context.Context, p auth.Principal, query string, minRole repo.Role, limit int32) ([]repo.Folder, error) {
	rows, err := s.q.SearchFoldersByTitle(ctx, dbsqlc.SearchFoldersByTitleParams{
		PrincipalType:  string(p.Type),
		PrincipalID:    p.ID,
		GoogleGroupIds: p.GoogleGroupIDs,
		Query:          query,
		MinRole:        string(minRole),
		RowLimit:       limit,
		RoleOrder:      repo.RoleOrderText(),
		InheritedRank:  inheritedRank,
	})
	if err != nil {
		return nil, err
	}
	// Each result has the breadcrumbs that the principal can see, which tell
	// apart folders with the same title.
	var out []repo.Folder
	for _, r := range rows {
		chain, err := s.FolderAccessChain(ctx, p, r.ID)
		if err != nil {
			return nil, err
		}
		out = append(out, repo.Folder{
			ID: r.ID, Title: r.Title, ParentFolderID: r.ParentFolderID, Personal: r.Personal,
			Owner:     auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail},
			Ancestors: repo.VisibleAncestors(chain),
		})
	}
	return out, nil
}

func (s *Store) FolderMayBroadenAccess(ctx context.Context, folderID string, owner auth.Principal) (bool, error) {
	return s.q.FolderMayBroadenAccess(ctx, dbsqlc.FolderMayBroadenAccessParams{FolderID: folderID, OwnerType: string(owner.Type), OwnerID: owner.ID})
}

func (s *Store) RecordFolderOpened(ctx context.Context, folderID string, p auth.Principal) error {
	return s.q.RecordFolderWorkspaceEntry(ctx, dbsqlc.RecordFolderWorkspaceEntryParams{FolderID: folderID, PrincipalType: string(p.Type), PrincipalID: p.ID})
}

func (s *Store) MoveDocumentToFolder(ctx context.Context, _ auth.Principal, folderID, docID string) (bool, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	// The may-broaden-access warning must describe the tree the document
	// actually landed in; serialize with tree mutations so the move and the
	// grant lookup observe the same ancestry.
	if err := q.AcquireFolderTreeLock(ctx, folderTreeLockID); err != nil {
		return false, err
	}
	doc, err := q.MoveDocumentToFolder(ctx, dbsqlc.MoveDocumentToFolderParams{FolderID: folderID, DocumentID: docID})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.Is(err, pgx.ErrNoRows) || errors.As(err, &pgErr) && pgErr.Code == "23503" { // document or destination folder does not exist
			return false, repo.ErrNotFound
		}
		return false, err
	}
	mayBroaden, err := q.FolderMayBroadenAccess(ctx, dbsqlc.FolderMayBroadenAccessParams{FolderID: folderID, OwnerType: doc.OwnerType, OwnerID: doc.OwnerID})
	if err != nil {
		return false, err
	}
	return mayBroaden, tx.Commit(ctx)
}

func (s *Store) ListFolderDocuments(ctx context.Context, _ auth.Principal, folderID string) ([]repo.Document, error) {
	rows, err := s.q.ListFolderDocuments(ctx, folderID)
	if err != nil {
		return nil, err
	}
	out := make([]repo.Document, 0, len(rows))
	for _, r := range rows {
		out = append(out, docFromFolderListing(r))
	}
	return out, nil
}

func docFromFolderListing(r dbsqlc.ListFolderDocumentsRow) repo.Document {
	return repo.Document{
		ID:               r.ID,
		Title:            r.Title,
		CurrentVersionID: r.CurrentVersionID,
		ParentFolderID:   r.ParentFolderID,
		Owner:            auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail},
		UpdatedAt:        r.UpdatedAt.Time.Format(time.RFC3339),
	}
}

// TransferProject makes to the owner of the project id in place of from. The
// one who was the owner stays as an editor, a grant of to on the project goes,
// as the owner has every role, and the change is recorded. It returns
// repo.ErrNotFound when id is no project, repo.ErrForbidden when from does not
// own it, and repo.ErrConflict when to owns a project of the same title.
func (s *Store) TransferProject(ctx context.Context, id string, from, to, by auth.Principal) (repo.Folder, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return repo.Folder{}, err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	owner, err := q.LockRootFolderOwner(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.Folder{}, repo.ErrNotFound
	}
	if err != nil {
		return repo.Folder{}, err
	}
	if owner.OwnerType != string(from.Type) || owner.OwnerID != from.ID {
		return repo.Folder{}, repo.ErrForbidden
	}
	if err := transferProject(ctx, q, id, from, to, by); err != nil {
		return repo.Folder{}, err
	}
	f, err := s.getFolder(ctx, q, id)
	if err != nil {
		return repo.Folder{}, err
	}
	return f, tx.Commit(ctx)
}

// transferProject gives the project, whose owner the caller locked, to to.
// The previous owner stays as an editor, and the change is recorded.
func transferProject(ctx context.Context, q *dbsqlc.Queries, id string, from, to, by auth.Principal) error {
	if err := q.UpdateFolderOwner(ctx, dbsqlc.UpdateFolderOwnerParams{ID: id, OwnerType: string(to.Type), OwnerID: to.ID}); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" { // root title uniqueness of the new owner
			return repo.ErrConflict
		}
		return err
	}
	if err := q.RevokeFolderGrantsOfPrincipal(ctx, dbsqlc.RevokeFolderGrantsOfPrincipalParams{ResourceID: id, PrincipalType: string(to.Type), PrincipalID: to.ID}); err != nil {
		return err
	}
	if _, err := q.UpsertResourceGrant(ctx, dbsqlc.UpsertResourceGrantParams{
		ID: newID("gr"), ResourceType: "folder", ResourceID: id,
		PrincipalType: string(from.Type), PrincipalID: from.ID, Role: string(repo.RoleEditor),
		GrantedByType: string(by.Type), GrantedByUserID: by.ID,
	}); err != nil {
		return err
	}
	return q.InsertFolderOwnerChange(ctx, dbsqlc.InsertFolderOwnerChangeParams{
		ID: newID("foc"), FolderID: id,
		FromType: string(from.Type), FromID: from.ID, ToType: string(to.Type), ToID: to.ID,
		ChangedByType: string(by.Type), ChangedByID: by.ID,
	})
}

func (s *Store) ListProjects(ctx context.Context, p auth.Principal) ([]repo.Project, error) {
	rows, err := s.q.ListProjects(ctx, dbsqlc.ListProjectsParams{
		PrincipalType:  string(p.Type),
		PrincipalID:    p.ID,
		GoogleGroupIds: p.GoogleGroupIDs,
		RoleOrder:      repo.RoleOrderText(),
	})
	if err != nil {
		return nil, err
	}
	out := make([]repo.Project, 0, len(rows))
	for _, r := range rows {
		project := repo.Project{
			ID: r.ID, Title: r.Title,
			Owner:   auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Name: r.OwnerName, Email: r.OwnerEmail},
			Role:    repo.RoleOfRank(int(r.RoleRank)),
			Members: int(r.Members), Everyone: r.Everyone, Documents: int(r.Documents),
		}
		if r.LastUpdated.Valid {
			project.LastUpdated = r.LastUpdated.Time.Format(time.RFC3339)
		}
		out = append(out, project)
	}
	return out, nil
}

func (s *Store) PersonalProject(ctx context.Context, user auth.Principal) (repo.Folder, error) {
	if user.Type != auth.PrincipalUser {
		return repo.Folder{}, repo.ErrNotFound
	}
	if err := s.q.EnsurePersonalFolder(ctx, dbsqlc.EnsurePersonalFolderParams{ID: newID("fld"), Title: repo.PersonalProjectTitle, UserID: user.ID}); err != nil {
		return repo.Folder{}, err
	}
	id, err := s.q.GetPersonalFolderID(ctx, user.ID)
	if err != nil {
		return repo.Folder{}, err
	}
	return s.GetFolder(ctx, id)
}

func (s *Store) ListSharedWithMe(ctx context.Context, p auth.Principal) ([]repo.SharedDocument, error) {
	rows, err := s.q.ListSharedWithMe(ctx, dbsqlc.ListSharedWithMeParams{
		PrincipalType:  string(p.Type),
		PrincipalID:    p.ID,
		GoogleGroupIds: p.GoogleGroupIDs,
	})
	if err != nil {
		return nil, err
	}
	out := make([]repo.SharedDocument, 0, len(rows))
	for _, r := range rows {
		d := repo.SharedDocument{
			Document: repo.Document{
				ID: r.ID, Title: r.Title, CurrentVersionID: r.CurrentVersionID.String,
				Owner: auth.Principal{Type: auth.PrincipalType(r.OwnerType), ID: r.OwnerID, Email: r.OwnerEmail, Name: r.OwnerName},
			},
			SharedBy: auth.Principal{Type: auth.PrincipalType(r.GrantedByType), ID: r.GrantedByID, Email: r.GrantedByEmail, Name: r.GrantedByName},
			SharedAt: pgTimeRFC3339(r.SharedAt),
		}
		if r.UpdatedAt.Valid {
			d.UpdatedAt = r.UpdatedAt.Time.Format(time.RFC3339)
		}
		out = append(out, d)
	}
	return out, nil
}
