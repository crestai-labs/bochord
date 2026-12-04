package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	dbsqlc "github.com/crestai-labs/bochord/api/internal/db/sqlc"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// ScriptDocument is a row of the operator's list of documents whose scripts
// may run.
type ScriptDocument struct {
	ID    string
	Title string
}

// DocumentScriptsAllowed reports whether the scripts of the document may run.
// It returns repo.ErrNotFound when no document has the ID.
func (s *Store) DocumentScriptsAllowed(ctx context.Context, docID string) (bool, error) {
	allowed, err := s.q.GetDocumentScriptsAllowed(ctx, docID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, repo.ErrNotFound
	}
	return allowed, err
}

// SetDocumentScriptsAllowed lets the scripts of the document run, or stops
// them. It returns repo.ErrNotFound when no document has the ID.
func (s *Store) SetDocumentScriptsAllowed(ctx context.Context, docID string, allowed bool) error {
	n, err := s.q.SetDocumentScriptsAllowed(ctx, dbsqlc.SetDocumentScriptsAllowedParams{ID: docID, ScriptsAllowed: allowed})
	if err != nil {
		return err
	}
	if n == 0 {
		return repo.ErrNotFound
	}
	return nil
}

// ListDocumentsWithScripts lists the documents whose scripts may run.
func (s *Store) ListDocumentsWithScripts(ctx context.Context) ([]ScriptDocument, error) {
	rows, err := s.q.ListDocumentsWithScripts(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]ScriptDocument, 0, len(rows))
	for _, r := range rows {
		out = append(out, ScriptDocument{ID: r.ID, Title: r.Title})
	}
	return out, nil
}
