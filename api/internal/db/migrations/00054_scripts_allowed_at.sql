-- +goose Up
-- When the scripts of a document were allowed. It is unknown for the
-- documents allowed before.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS scripts_allowed_at TIMESTAMPTZ;

-- +goose Down
ALTER TABLE documents DROP COLUMN IF EXISTS scripts_allowed_at;
