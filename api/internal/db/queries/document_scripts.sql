-- Whether the scripts of a document may run (bochord-server docs ...).

-- name: GetDocumentScriptsAllowed :one
SELECT scripts_allowed FROM documents WHERE id = $1;

-- name: SetDocumentScriptsAllowed :execrows
-- scripts_allowed_at keeps the time of the first allow since the last deny.
UPDATE documents
SET scripts_allowed = @scripts_allowed,
    scripts_allowed_at = CASE WHEN NOT @scripts_allowed THEN NULL
                              WHEN scripts_allowed THEN scripts_allowed_at
                              ELSE now() END
WHERE id = @id;

-- name: ListDocumentsWithScripts :many
SELECT id, title FROM documents WHERE scripts_allowed ORDER BY id;
