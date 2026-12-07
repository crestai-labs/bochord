package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	dbsqlc "github.com/crestai-labs/bochord/api/internal/db/sqlc"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// UserStatus is a row of the operator's user list.
type UserStatus struct {
	ID       string
	Email    string
	Disabled bool
}

// UserRevocation counts the credentials that a revocation ended, beyond the
// signed sessions and MCP access tokens, which are not stored.
type UserRevocation struct {
	CLICredentials int64
	OAuthGrants    int64
}

// ListUserStatuses lists every user by email.
func (s *Store) ListUserStatuses(ctx context.Context) ([]UserStatus, error) {
	rows, err := s.q.ListUsersForOperator(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]UserStatus, 0, len(rows))
	for _, r := range rows {
		out = append(out, UserStatus{ID: r.ID, Email: r.Email, Disabled: r.Disabled})
	}
	return out, nil
}

// DisableUser locks the user with the email out and revokes what
// RevokeUserSessions revokes. The keys of the service accounts that the user
// owns stop working while the user is disabled. It returns ErrNotFound when
// no user has the email.
func (s *Store) DisableUser(ctx context.Context, email string) (UserRevocation, error) {
	return s.revokeUser(ctx, email, true)
}

// RevokeUserSessions ends the user's browser sessions, MCP access and refresh
// tokens, CLI tokens, and pending CLI and MCP authorization codes. The user
// can sign in again. It returns ErrNotFound when no user has the email.
func (s *Store) RevokeUserSessions(ctx context.Context, email string) (UserRevocation, error) {
	return s.revokeUser(ctx, email, false)
}

// EnableUser undoes DisableUser. The revoked credentials stay revoked. It
// returns ErrNotFound when no user has the email.
func (s *Store) EnableUser(ctx context.Context, email string) error {
	id, err := s.q.GetUserIDByEmail(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.ErrNotFound
	}
	if err != nil {
		return err
	}
	return s.q.SetUserEnabled(ctx, id)
}

func (s *Store) revokeUser(ctx context.Context, email string, disable bool) (UserRevocation, error) {
	var out UserRevocation
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return out, err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	id, err := q.GetUserIDByEmail(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		return out, repo.ErrNotFound
	}
	if err != nil {
		return out, err
	}
	if out, err = revokeUserID(ctx, q, id, disable); err != nil {
		return out, err
	}
	return out, tx.Commit(ctx)
}

// revokeUserID revokes what revokeUser does, for the user with the ID.
func revokeUserID(ctx context.Context, q *dbsqlc.Queries, id string, disable bool) (UserRevocation, error) {
	var out UserRevocation
	var err error
	if disable {
		if err := q.SetUserDisabled(ctx, id); err != nil {
			return out, err
		}
	}
	if err := q.RevokeUserSessions(ctx, id); err != nil {
		return out, err
	}
	if out.CLICredentials, err = q.RevokeAllCLICredentials(ctx, id); err != nil {
		return out, err
	}
	if out.OAuthGrants, err = q.DeleteUserOAuthGrants(ctx, id); err != nil {
		return out, err
	}
	return out, nil
}
