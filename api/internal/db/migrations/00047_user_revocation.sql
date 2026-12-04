-- +goose Up
-- disabled_at locks a user out of every credential: sessions, MCP tokens, CLI
-- tokens, and the keys of the service accounts that the user owns.
-- sessions_valid_after rejects the signed sessions and MCP access tokens that
-- were issued before it.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS disabled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sessions_valid_after TIMESTAMPTZ;

-- +goose Down
ALTER TABLE users
  DROP COLUMN IF EXISTS sessions_valid_after,
  DROP COLUMN IF EXISTS disabled_at;
