-- +goose Up
-- The record of each change of the owner of a project: who changed it, when,
-- and from whom to whom. It outlives the folder.
CREATE TABLE folder_owner_changes (
  id TEXT PRIMARY KEY,
  folder_id TEXT NOT NULL,
  from_type TEXT NOT NULL,
  from_id TEXT NOT NULL,
  to_type TEXT NOT NULL,
  to_id TEXT NOT NULL,
  changed_by_type TEXT NOT NULL,
  changed_by_id TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX folder_owner_changes_folder_idx ON folder_owner_changes(folder_id, changed_at);

-- +goose Down
DROP TABLE folder_owner_changes;
