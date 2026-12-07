-- +goose Up
-- The administrators of the deployment (BOCHORD_ADMIN_EMAILS) see who signed
-- in and when, stop people and bots, and every change they make is recorded.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
-- The time of the first sign-in is not known for those who signed in before:
-- the row was made then, unless someone shared with them first.
UPDATE users SET first_login_at = created_at WHERE google_sub IS NOT NULL AND first_login_at IS NULL;

-- A bot that an administrator stopped stays stopped until an administrator
-- starts it again: its owner cannot.
ALTER TABLE service_accounts
  ADD COLUMN IF NOT EXISTS disabled_by_admin BOOLEAN NOT NULL DEFAULT false;

-- What the administrators did. actor_email and target_label keep what the
-- row named at the time; target_label never holds the title of a document or
-- the name of a folder below a project.
CREATE TABLE admin_actions (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  target_label TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX admin_actions_created_idx ON admin_actions(created_at DESC, id DESC);

-- +goose Down
DROP TABLE admin_actions;
ALTER TABLE service_accounts DROP COLUMN IF EXISTS disabled_by_admin;
ALTER TABLE users
  DROP COLUMN IF EXISTS last_login_at,
  DROP COLUMN IF EXISTS first_login_at;
