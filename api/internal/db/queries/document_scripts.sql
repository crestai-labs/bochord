-- Whether the scripts of a document may run (slashdocs-server docs ...).

-- name: GetDocumentScriptsAllowed :one
SELECT scripts_allowed FROM documents WHERE id = $1;

-- name: SetDocumentScriptsAllowed :execrows
UPDATE documents SET scripts_allowed = $2 WHERE id = $1;

-- name: ListDocumentsWithScripts :many
SELECT id, title FROM documents WHERE scripts_allowed ORDER BY id;
