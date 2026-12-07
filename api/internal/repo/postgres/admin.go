package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/crestai-labs/bochord/api/internal/auth"
	dbsqlc "github.com/crestai-labs/bochord/api/internal/db/sqlc"
	"github.com/crestai-labs/bochord/api/internal/repo"
)

// The administration of the deployment (/v1/admin). The server decides who
// is an administrator; the store records what they do.

func timeText(t pgtype.Timestamptz) string {
	if !t.Valid {
		return ""
	}
	return t.Time.UTC().Format(time.RFC3339)
}

// ListAdminUsers lists every user by email. Admin is left for the caller.
func (s *Store) ListAdminUsers(ctx context.Context) ([]repo.AdminUser, error) {
	rows, err := s.q.AdminListUsers(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]repo.AdminUser, 0, len(rows))
	for _, r := range rows {
		out = append(out, repo.AdminUser{
			ID: r.ID, Email: r.Email, Name: r.Name,
			FirstLoginAt: timeText(r.FirstLoginAt), LastLoginAt: timeText(r.LastLoginAt),
			Disabled: r.DisabledAt.Valid, DisabledAt: timeText(r.DisabledAt),
			Projects: int(r.Projects), ServiceAccounts: int(r.ServiceAccounts),
		})
	}
	return out, nil
}

// AdminGetUser is the user with the ID. It returns repo.ErrNotFound when
// there is none.
func (s *Store) AdminGetUser(ctx context.Context, id string) (repo.AdminPerson, error) {
	u, err := s.q.AdminGetUser(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.AdminPerson{}, repo.ErrNotFound
	}
	if err != nil {
		return repo.AdminPerson{}, err
	}
	return repo.AdminPerson{ID: u.ID, Email: u.Email, Name: u.Name, Disabled: u.DisabledAt.Valid}, nil
}

// AdminSetUserDisabled stops the user, as DisableUser does, or starts them
// again, and records it as done by the administrator. It returns
// repo.ErrNotFound when no user has the ID.
func (s *Store) AdminSetUserDisabled(ctx context.Context, id string, disabled bool, by auth.Principal) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	u, err := q.AdminGetUser(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.ErrNotFound
	}
	if err != nil {
		return err
	}
	action := repo.AdminActionEnableUser
	if disabled {
		action = repo.AdminActionDisableUser
		if _, err := revokeUserID(ctx, q, id, true); err != nil {
			return err
		}
	} else if err := q.SetUserEnabled(ctx, id); err != nil {
		return err
	}
	if err := insertAdminAction(ctx, q, by, action, "user", id, u.Email, ""); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// ListAdminServiceAccounts lists every bot by address.
func (s *Store) ListAdminServiceAccounts(ctx context.Context) ([]repo.AdminServiceAccount, error) {
	rows, err := s.q.AdminListServiceAccounts(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]repo.AdminServiceAccount, 0, len(rows))
	for _, r := range rows {
		out = append(out, repo.AdminServiceAccount{
			ID: r.ID, Name: r.Name,
			Owner:     repo.AdminPerson{ID: r.OwnerID, Email: r.OwnerEmail, Name: r.OwnerName, Disabled: r.OwnerDisabled},
			CreatedAt: timeText(r.CreatedAt), Disabled: r.DisabledAt.Valid, AdminDisabled: r.DisabledByAdmin,
			LastUsedAt: timeText(r.LastUsedAt),
		})
	}
	return out, nil
}

// AdminSetServiceAccountDisabled stops the bot, so that its keys do not
// work, or starts it again, and records it as done by the administrator.
// Its owner cannot start a bot that an administrator stopped. It returns
// repo.ErrNotFound when no bot has the ID.
func (s *Store) AdminSetServiceAccountDisabled(ctx context.Context, id string, disabled bool, by auth.Principal) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer rollback(ctx, tx)
	q := s.q.WithTx(tx)
	sa, err := q.GetServiceAccount(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return repo.ErrNotFound
	}
	if err != nil {
		return err
	}
	action := repo.AdminActionEnableServiceAccount
	if disabled {
		action = repo.AdminActionDisableServiceAccount
		_, err = q.AdminSetServiceAccountDisabled(ctx, id)
	} else {
		_, err = q.AdminSetServiceAccountEnabled(ctx, id)
	}
	if err != nil {
		return err
	}
	if err := insertAdminAction(ctx, q, by, action, "service_account", id, sa.Name, ""); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// ListAdminActions lists what the administrators did, the newest first.
func (s *Store) ListAdminActions(ctx context.Context, limit int) ([]repo.AdminAction, error) {
	rows, err := s.q.ListAdminActions(ctx, int32(min(max(limit, 1), 1000))) // clamped to 1..1000
	if err != nil {
		return nil, err
	}
	out := make([]repo.AdminAction, 0, len(rows))
	for _, r := range rows {
		out = append(out, repo.AdminAction{
			ID:     r.ID,
			Actor:  repo.AdminPerson{ID: r.ActorID, Email: r.ActorEmail, Name: r.ActorName},
			Action: r.Action, TargetType: r.TargetType, TargetID: r.TargetID,
			TargetLabel: r.TargetLabel, Detail: r.Detail, At: timeText(r.CreatedAt),
		})
	}
	return out, nil
}

func insertAdminAction(ctx context.Context, q *dbsqlc.Queries, by auth.Principal, action, targetType, targetID, label, detail string) error {
	return q.InsertAdminAction(ctx, dbsqlc.InsertAdminActionParams{
		ID: newID("adm"), ActorID: by.ID, ActorEmail: by.Email, Action: action,
		TargetType: targetType, TargetID: targetID, TargetLabel: label, Detail: detail,
	})
}
