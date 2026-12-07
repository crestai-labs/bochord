-- +goose Up
-- A project (a folder at the top) has admins: they manage its members and
-- settings. Only a folder grant may give admin; the server gives it on a
-- project only.
ALTER TABLE resource_grants DROP CONSTRAINT resource_grants_role_check;
ALTER TABLE resource_grants
  ADD CONSTRAINT resource_grants_role_check CHECK (
    role IN ('viewer','commenter','editor')
    OR (role = 'admin' AND resource_type = 'folder')
  );

-- +goose Down
UPDATE resource_grants SET role='editor' WHERE role='admin';
ALTER TABLE resource_grants DROP CONSTRAINT resource_grants_role_check;
ALTER TABLE resource_grants
  ADD CONSTRAINT resource_grants_role_check CHECK (role IN ('viewer','commenter','editor'));
