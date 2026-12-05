-- +goose Up
-- Pins become favorites: the same rows, under the new name.
ALTER TABLE pins RENAME TO favorites;
ALTER TABLE favorites RENAME COLUMN pinned_at TO favorited_at;
ALTER INDEX pins_pkey RENAME TO favorites_pkey;
ALTER INDEX pins_principal_idx RENAME TO favorites_principal_idx;
ALTER TABLE favorites RENAME CONSTRAINT pins_resource_type_check TO favorites_resource_type_check;

-- +goose Down
ALTER TABLE favorites RENAME CONSTRAINT favorites_resource_type_check TO pins_resource_type_check;
ALTER INDEX favorites_principal_idx RENAME TO pins_principal_idx;
ALTER INDEX favorites_pkey RENAME TO pins_pkey;
ALTER TABLE favorites RENAME COLUMN favorited_at TO pinned_at;
ALTER TABLE favorites RENAME TO pins;
