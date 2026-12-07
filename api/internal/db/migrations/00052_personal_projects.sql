-- +goose Up
-- Each person has one project of their own, My project: a folder at the top
-- that only they see. It takes no grants; a document in it is shared one at
-- a time.
ALTER TABLE folders ADD COLUMN personal BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE folders ADD CONSTRAINT folders_personal_check
  CHECK (NOT personal OR (owner_type = 'user' AND parent_folder_id IS NULL));
CREATE UNIQUE INDEX folders_personal_owner_idx ON folders(owner_id) WHERE personal;

-- My project does not take a title of the projects of its owner.
DROP INDEX folders_owner_sibling_title_idx;
CREATE UNIQUE INDEX folders_owner_sibling_title_idx
  ON folders (owner_type, owner_id, COALESCE(parent_folder_id, ''), lower(title))
  WHERE NOT personal;

-- A grant on My project, or on a folder in it, would show it to others.
-- +goose StatementBegin
CREATE FUNCTION resource_grants_not_personal() RETURNS trigger AS $$
BEGIN
  IF NEW.resource_type = 'folder' AND NEW.revoked_at IS NULL AND EXISTS (
    WITH RECURSIVE up(id, parent, personal, depth) AS (
      SELECT f.id, f.parent_folder_id, f.personal, 1 FROM folders f WHERE f.id = NEW.resource_id
      UNION ALL
      SELECT f.id, f.parent_folder_id, f.personal, up.depth + 1
      FROM folders f JOIN up ON f.id = up.parent
      WHERE up.depth < 64
    )
    SELECT 1 FROM up WHERE up.personal
  ) THEN
    RAISE EXCEPTION 'a personal project takes no grants' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
-- +goose StatementEnd
CREATE TRIGGER resource_grants_not_personal
  BEFORE INSERT OR UPDATE ON resource_grants
  FOR EACH ROW EXECUTE FUNCTION resource_grants_not_personal();

-- Every person has one. The IDs use the alphabet of the server's IDs.
INSERT INTO folders(id, title, owner_type, owner_id, personal)
SELECT 'fld_' || translate(substr(md5(random()::text || u.id), 1, 16), '0189', 'wxyz'),
       'My project', 'user', u.id, true
FROM users u;

-- A document at the top goes to the My project of its owner, or of the
-- person who owns its bot. It keeps its owner and its ID.
UPDATE documents d SET parent_folder_id = f.id
FROM folders f
WHERE d.parent_folder_id IS NULL
  AND f.personal
  AND f.owner_id = CASE
    WHEN d.owner_type = 'user' THEN d.owner_id
    ELSE (SELECT sa.owner_user_id FROM service_accounts sa WHERE sa.id = d.owner_id)
  END;

-- +goose Down
UPDATE documents SET parent_folder_id = NULL
WHERE parent_folder_id IN (SELECT id FROM folders WHERE personal);
DELETE FROM folders WHERE parent_folder_id IN (SELECT id FROM folders WHERE personal);
DELETE FROM folders WHERE personal;
DROP TRIGGER resource_grants_not_personal ON resource_grants;
DROP FUNCTION resource_grants_not_personal();
DROP INDEX folders_owner_sibling_title_idx;
CREATE UNIQUE INDEX folders_owner_sibling_title_idx
  ON folders (owner_type, owner_id, COALESCE(parent_folder_id, ''), lower(title));
DROP INDEX folders_personal_owner_idx;
ALTER TABLE folders DROP CONSTRAINT folders_personal_check;
ALTER TABLE folders DROP COLUMN personal;
