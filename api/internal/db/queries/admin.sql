-- The administration of the deployment (/v1/admin). Nothing here returns the
-- title of a document or the name of a folder below a project.

-- name: StampUserLogin :exec
UPDATE users SET first_login_at = COALESCE(first_login_at, now()), last_login_at = now() WHERE id = $1;

-- name: AdminListUsers :many
-- projects counts the shared projects that the user owns, not My project.
SELECT u.id, u.email, u.name, u.first_login_at, u.last_login_at, u.disabled_at,
       (SELECT count(*) FROM folders f
        WHERE f.parent_folder_id IS NULL AND NOT f.personal AND f.owner_type = 'user' AND f.owner_id = u.id)::int AS projects,
       -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
       (SELECT count(*) FROM service_accounts sa WHERE sa.owner_user_id = u.id)::int AS service_accounts
FROM users u
ORDER BY lower(u.email), u.id;

-- name: AdminGetUser :one
SELECT id, email, name, disabled_at FROM users WHERE id = $1;

-- name: AdminListServiceAccounts :many
SELECT sa.id, sa.name, sa.created_at, sa.disabled_at, sa.disabled_by_admin,
       u.id AS owner_id, u.email AS owner_email, u.name AS owner_name, (u.disabled_at IS NOT NULL)::bool AS owner_disabled,
       -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
       (SELECT max(k.last_used_at) FROM service_account_keys k WHERE k.service_account_id = sa.id)::timestamptz AS last_used_at
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
FROM service_accounts sa JOIN users u ON u.id = sa.owner_user_id
ORDER BY lower(sa.name), sa.id;

-- name: AdminSetServiceAccountDisabled :execrows
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
UPDATE service_accounts SET disabled_at = COALESCE(disabled_at, now()), disabled_by_admin = true WHERE id = $1;

-- name: AdminSetServiceAccountEnabled :execrows
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
UPDATE service_accounts SET disabled_at = NULL, disabled_by_admin = false WHERE id = $1;

-- name: InsertAdminAction :exec
INSERT INTO admin_actions(id, actor_id, actor_email, action, target_type, target_id, target_label, detail)
VALUES (@id, @actor_id, @actor_email, @action, @target_type, @target_id, @target_label, @detail);

-- name: ListAdminActions :many
SELECT a.id, a.actor_id, a.actor_email, COALESCE(u.name, '')::text AS actor_name, a.action, a.target_type, a.target_id,
       a.target_label, a.detail, a.created_at
FROM admin_actions a LEFT JOIN users u ON u.id = a.actor_id
ORDER BY a.created_at DESC, a.id DESC
LIMIT @row_limit;
