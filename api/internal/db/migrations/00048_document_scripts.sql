-- +goose Up
-- scripts_allowed lets the scripts of a document run when the deployment
-- renders documents without scripts by default. Only the operator sets it
-- (slashdocs-server docs allow-scripts).
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS scripts_allowed BOOLEAN NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE documents
  DROP COLUMN IF EXISTS scripts_allowed;
