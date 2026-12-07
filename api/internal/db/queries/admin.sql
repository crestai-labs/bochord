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

-- name: AdminListProjects :many
-- Every project, My project of each person among them, with its owner, the
-- members (the owner and each other principal of a grant, not anyone), the
-- documents in it and the time of the last change.
WITH RECURSIVE tree(project_id, folder_id, depth) AS (
  SELECT f.id, f.id, 1 FROM folders f WHERE f.parent_folder_id IS NULL
  UNION ALL
  SELECT t.project_id, f.id, t.depth+1 FROM folders f JOIN tree t ON f.parent_folder_id=t.folder_id WHERE t.depth < 64
), stats AS (
  SELECT t.project_id, count(d.id)::int AS documents, max(d.updated_at) AS last_document
  FROM tree t LEFT JOIN documents d ON d.parent_folder_id=t.folder_id
  GROUP BY t.project_id
)
SELECT p.id, p.title, p.personal, p.owner_type, p.owner_id,
       COALESCE(u.name, sa.name, '')::text AS owner_name, COALESCE(u.email, '')::text AS owner_email,
       (COALESCE(u.disabled_at, sa.disabled_at) IS NOT NULL)::bool AS owner_disabled,
       (1 + (SELECT count(*) FROM (
          SELECT DISTINCT g.principal_type, g.principal_id FROM resource_grants g
          WHERE g.resource_type='folder' AND g.resource_id=p.id AND g.revoked_at IS NULL
            AND g.principal_type <> 'anyone'
            AND NOT (g.principal_type=p.owner_type AND g.principal_id=p.owner_id)
        ) m))::int AS members,
       EXISTS(
         SELECT 1 FROM resource_grants g
         WHERE g.resource_type='folder' AND g.resource_id=p.id AND g.revoked_at IS NULL AND g.principal_type='anyone'
       )::bool AS everyone,
       COALESCE(s.documents, 0)::int AS documents,
       GREATEST(p.updated_at, COALESCE(s.last_document, p.updated_at))::timestamptz AS last_updated
FROM folders p
JOIN stats s ON s.project_id=p.id
LEFT JOIN users u ON p.owner_type='user' AND p.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON p.owner_type='service_account' AND p.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE p.parent_folder_id IS NULL
ORDER BY p.personal, lower(p.title), lower(COALESCE(u.email, sa.name, '')), p.id;

-- name: AdminGetProject :one
-- A project at the top. No row for a folder below one.
SELECT p.id, p.title, p.personal, p.owner_type, p.owner_id,
       COALESCE(u.name, sa.name, '')::text AS owner_name, COALESCE(u.email, '')::text AS owner_email,
       (COALESCE(u.disabled_at, sa.disabled_at) IS NOT NULL)::bool AS owner_disabled
FROM folders p
LEFT JOIN users u ON p.owner_type='user' AND p.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON p.owner_type='service_account' AND p.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE p.id = @id AND p.parent_folder_id IS NULL;

-- name: AdminProjectGrants :many
-- The grants on a project itself, not on the folders below it.
SELECT g.principal_type, g.principal_id,
       COALESCE(u.email, gg.email, '')::text AS principal_email,
       COALESCE(u.name, sa.name, gg.display_name, '')::text AS principal_name,
       (COALESCE(u.disabled_at, sa.disabled_at) IS NOT NULL)::bool AS principal_disabled,
       g.role
FROM resource_grants g
LEFT JOIN users u ON g.principal_type='user' AND g.principal_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON g.principal_type='service_account' AND g.principal_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN google_groups gg ON g.principal_type='google_group' AND g.principal_id=gg.id
WHERE g.resource_type='folder' AND g.resource_id = @id AND g.revoked_at IS NULL
ORDER BY array_position(@role_order::text[], g.role) DESC, g.principal_type='anyone' DESC, lower(COALESCE(u.email, sa.name, gg.email, '')), g.principal_id;

-- name: AdminListScripts :many
-- The documents whose scripts may run, with the project that holds each.
WITH RECURSIVE up(doc_id, folder_id, parent_id, depth) AS (
  SELECT d.id, f.id, f.parent_folder_id, 1
  FROM documents d JOIN folders f ON f.id=d.parent_folder_id
  WHERE d.scripts_allowed
  UNION ALL
  SELECT up.doc_id, f.id, f.parent_folder_id, up.depth+1
  FROM up JOIN folders f ON f.id=up.parent_id
  WHERE up.depth < 64
)
SELECT d.id, d.owner_type, d.owner_id,
       COALESCE(u.name, sa.name, '')::text AS owner_name, COALESCE(u.email, '')::text AS owner_email,
       d.scripts_allowed_at,
       COALESCE(p.id, '')::text AS project_id, COALESCE(p.title, '')::text AS project_title,
       COALESCE(p.personal, false)::bool AS project_personal
FROM documents d
LEFT JOIN up ON up.doc_id=d.id AND up.parent_id IS NULL
LEFT JOIN folders p ON p.id=up.folder_id
LEFT JOIN users u ON d.owner_type='user' AND d.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON d.owner_type='service_account' AND d.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE d.scripts_allowed
ORDER BY d.scripts_allowed_at DESC NULLS LAST, d.id;
