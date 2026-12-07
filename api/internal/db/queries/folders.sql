-- name: AcquireFolderTreeLock :exec
-- Serializes folder-structure mutations (create under a parent, re-parent,
-- delete, move documents) for the rest of the transaction. Cycle and depth
-- invariants are check-then-write and cannot be expressed as constraints, so
-- concurrent tree mutations must not interleave. Folder trees are small and
-- mutations rare; one global transaction-scoped advisory lock keeps this
-- simple and obviously correct.
SELECT pg_advisory_xact_lock(@lock_id);

-- name: InsertFolder :exec
INSERT INTO folders(id,title,owner_type,owner_id,parent_folder_id)
VALUES(@id,@title,@owner_type,@owner_id,NULLIF(@parent_folder_id::text,''));

-- name: GetFolder :one
SELECT f.id, f.title, f.owner_type, f.owner_id,
       COALESCE(f.parent_folder_id,'') AS parent_folder_id, f.personal,
       COALESCE(u.name,sa.name,'') AS owner_name,
       COALESCE(u.email,'') AS owner_email
FROM folders f
LEFT JOIN users u ON f.owner_type='user' AND f.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON f.owner_type='service_account' AND f.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE f.id= @id;

-- name: ListFolderAncestors :many
-- Breadcrumbs for a folder: its ancestors starting from @folder_id upwards,
-- returned root-first.
WITH RECURSIVE anc(id, title, parent, depth) AS (
  SELECT f.id, f.title, COALESCE(f.parent_folder_id,''), 1
  FROM folders f WHERE f.id= @folder_id
  UNION ALL
  SELECT f.id, f.title, COALESCE(f.parent_folder_id,''), a.depth+1
  FROM folders f JOIN anc a ON f.id=a.parent
  WHERE a.parent != '' AND a.depth < sqlc.arg(max_depth)::int
)
SELECT id, title FROM anc ORDER BY depth DESC;

-- name: GetFolderDepth :one
-- Number of folders on the path from @folder_id up to its root (0 when the
-- folder does not exist).
WITH RECURSIVE a(fid, depth) AS (
  SELECT f0.id, 1 FROM folders f0 WHERE f0.id = @folder_id
  UNION ALL
  SELECT f.id, a.depth+1
  FROM folders f
  JOIN a ON f.id=(SELECT parent_folder_id FROM folders WHERE folders.id=a.fid)
  WHERE a.depth < 64 AND (SELECT parent_folder_id FROM folders WHERE folders.id=a.fid) IS NOT NULL
)
SELECT COALESCE(MAX(depth),0)::int AS depth FROM a;

-- name: GetFolderSubtreeHeight :one
-- Height of the subtree rooted at @folder_id, counting the folder itself.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id WHERE d.depth < 64
)
SELECT COALESCE(MAX(depth),0)::int AS height FROM d;

-- name: IsFolderAncestorOf :one
-- Reports whether @folder_id appears on the ancestor chain that starts at
-- @start_id (inclusive). Used to reject re-parenting that would create a cycle.
WITH RECURSIVE chain_up AS (
  SELECT f0.id AS fid, 1 AS depth FROM folders f0 WHERE f0.id = @start_id
  UNION ALL
  SELECT f.parent_folder_id AS fid, cu.depth+1 AS depth
  FROM folders f JOIN chain_up cu ON f.id = cu.fid
  WHERE f.parent_folder_id IS NOT NULL AND cu.depth < 64
)
SELECT (COUNT(*) > 0)::bool AS is_ancestor FROM chain_up WHERE fid = @folder_id::text;

-- name: UpdateFolderTitleAndParent :exec
UPDATE folders SET title= @title, parent_folder_id=NULLIF(@parent_folder_id::text,''), updated_at=now() WHERE id= @id;

-- name: UpdateFolderTitle :exec
UPDATE folders SET title= @title, updated_at=now() WHERE id= @id;

-- name: UpdateFolderParent :exec
UPDATE folders SET parent_folder_id=NULLIF(@parent_folder_id::text,''), updated_at=now() WHERE id= @id;

-- name: GetFolderOwnership :one
SELECT EXISTS(SELECT 1 FROM folders f WHERE f.id = @folder_id)::bool AS folder_exists,
       EXISTS(SELECT 1 FROM folders f WHERE f.id = @folder_id AND f.owner_type = @owner_type AND f.owner_id = @owner_id)::bool AS is_owner;

-- name: ListFolderSubtreeOrphans :many
-- The folders that other principals own directly inside the folders that
-- DeleteFolderSubtree removes. Like Google Drive, a folder delete keeps them.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id
  WHERE d.depth < 64 AND f.owner_type= @owner_type AND f.owner_id= @owner_id
)
SELECT f.id, f.title, f.owner_type, f.owner_id
FROM folders f JOIN d ON f.parent_folder_id=d.id
WHERE NOT (f.owner_type= @owner_type AND f.owner_id= @owner_id);

-- name: DeleteFolderSubtree :execrows
-- Deletes the folder and every folder below it that the same principal owns.
-- The walk stops at folders that other principals own.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id
  WHERE d.depth < 64 AND f.owner_type= @owner_type AND f.owner_id= @owner_id
)
DELETE FROM folders WHERE id IN (SELECT id FROM d);

-- name: CountFolderTreeDocuments :one
-- The documents in the folder and in every folder below it, of any owner.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id WHERE d.depth < 64
)
SELECT count(*)::int FROM documents WHERE parent_folder_id IN (SELECT id FROM d);

-- name: DeleteFolderTree :execrows
-- Deletes the folder and every folder below it, of any owner.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id WHERE d.depth < 64
)
DELETE FROM folders WHERE id IN (SELECT id FROM d);

-- name: MoveFolderSubtreeDocuments :exec
-- Moves the documents of the folders that DeleteFolderSubtree removes to
-- @parent_folder_id, so that a delete keeps them in the project.
WITH RECURSIVE d(id, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.id, d.depth+1 FROM folders f JOIN d ON f.parent_folder_id=d.id
  WHERE d.depth < 64 AND f.owner_type= @owner_type AND f.owner_id= @owner_id
)
UPDATE documents SET parent_folder_id= @parent_folder_id::text, updated_at=now()
WHERE parent_folder_id IN (SELECT id FROM d);

-- name: ChildFolderTitleTaken :one
SELECT EXISTS(
  SELECT 1 FROM folders WHERE parent_folder_id= @parent_folder_id::text AND lower(title)=lower(@title)
)::bool;

-- name: FindRootFoldersByTitle :many
-- Resolves the first segment of a folder path: root folders with the given
-- title that the principal owns or can reach through a grant. Owned folders
-- sort first so an owned folder wins over a same-named shared one.
SELECT f.id, f.title, f.owner_type, f.owner_id,
       COALESCE(u.name,sa.name,'') AS owner_name, COALESCE(u.email,'') AS owner_email
FROM folders f
LEFT JOIN users u ON f.owner_type='user' AND f.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON f.owner_type='service_account' AND f.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE COALESCE(f.parent_folder_id,'')=''
  AND lower(f.title)=lower(@title)
  AND (
    (f.owner_type= @principal_type AND f.owner_id= @principal_id)
    OR EXISTS (
      SELECT 1 FROM resource_grants g
      WHERE g.resource_type='folder' AND g.resource_id=f.id
        AND g.revoked_at IS NULL
        AND ((g.principal_type= @principal_type AND g.principal_id= @principal_id)
          OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[]))
          OR g.principal_type='anyone')
    )
  )
ORDER BY CASE WHEN f.owner_type= @principal_type AND f.owner_id= @principal_id THEN 0 ELSE 1 END;

-- name: FindChildFolderIDByTitle :one
SELECT id FROM folders WHERE parent_folder_id= @parent_folder_id::text AND lower(title)=lower(@title) LIMIT 1;

-- name: ListRootFolderEntries :many
-- A principal's folder workspace: root folders they own or hold an explicit
-- grant on, root folders they opened that are still shared with "anyone", and
-- shared subfolders they opened whose ancestors they have no workspace entry
-- for (so a folder deep in someone else's tree surfaces at the top level).
WITH RECURSIVE anc(folder_id, ancestor_id, depth) AS (
  SELECT c.id, c.parent_folder_id, 1 FROM folders c WHERE c.parent_folder_id IS NOT NULL
  UNION ALL
  SELECT a.folder_id, p.parent_folder_id, a.depth+1
  FROM folders p JOIN anc a ON p.id=a.ancestor_id
  WHERE p.parent_folder_id IS NOT NULL AND a.depth < 20
)
SELECT f.id, f.title, f.owner_type, f.owner_id,
       COALESCE(f.parent_folder_id,'') AS parent_folder_id,
       COALESCE(u.name,sa.name,'') AS owner_name, COALESCE(u.email,'') AS owner_email,
       COALESCE(we.last_opened_at, f.created_at)::timestamptz AS last_active
FROM folders f
LEFT JOIN users u ON f.owner_type='user' AND f.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON f.owner_type='service_account' AND f.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN folder_workspace_entries we ON we.folder_id=f.id AND we.principal_type= @principal_type AND we.principal_id= @principal_id
WHERE (
  COALESCE(f.parent_folder_id,'')=''
  AND NOT f.personal
  AND (
    (f.owner_type= @principal_type AND f.owner_id= @principal_id)
    OR EXISTS (
      SELECT 1 FROM resource_grants g
      WHERE g.resource_type='folder' AND g.resource_id=f.id
        AND g.revoked_at IS NULL
        AND ((g.principal_type= @principal_type AND g.principal_id= @principal_id)
          OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[])))
    )
    OR (
      EXISTS (
        SELECT 1 FROM folder_workspace_entries w
        WHERE w.folder_id=f.id
          AND w.principal_type= @principal_type AND w.principal_id= @principal_id
      )
      AND EXISTS (
        SELECT 1 FROM resource_grants g
        WHERE g.resource_type='folder' AND g.resource_id=f.id
          AND g.revoked_at IS NULL
          AND g.principal_type='anyone'
      )
    )
  )
)
OR (
  f.parent_folder_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM folder_workspace_entries w
    WHERE w.folder_id=f.id
      AND w.principal_type= @principal_type AND w.principal_id= @principal_id
  )
  -- A workspace row is only a recency signal, never an authorization grant.
  -- Re-check the same effective folder access used by FolderAccessChain:
  -- ownership of this folder, or an active direct/inherited principal/anyone
  -- grant on this folder or one of its ancestors.
  AND (
    (f.owner_type= @principal_type AND f.owner_id= @principal_id)
    OR EXISTS (
      SELECT 1 FROM resource_grants g
      WHERE g.resource_type='folder' AND g.revoked_at IS NULL
        AND (
          g.resource_id=f.id
          OR EXISTS (
            SELECT 1 FROM anc granted_ancestor
            WHERE granted_ancestor.folder_id=f.id
              AND granted_ancestor.ancestor_id=g.resource_id
          )
        )
        AND (
          (g.principal_type= @principal_type AND g.principal_id= @principal_id)
          OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[]))
          OR g.principal_type='anyone'
        )
    )
  )
  AND NOT EXISTS (
    SELECT 1 FROM folder_workspace_entries fw
    JOIN anc ON fw.folder_id=anc.ancestor_id
    WHERE anc.folder_id=f.id
      AND fw.principal_type= @principal_type AND fw.principal_id= @principal_id
  )
)
ORDER BY COALESCE(we.last_opened_at, f.created_at) DESC
LIMIT 51;

-- name: ListChildFolders :many
SELECT f.id, f.title, f.owner_type, f.owner_id,
       COALESCE(f.parent_folder_id,'') AS parent_folder_id,
       COALESCE(u.name,sa.name,'') AS owner_name, COALESCE(u.email,'') AS owner_email,
       f.updated_at
FROM folders f
LEFT JOIN users u ON f.owner_type='user' AND f.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON f.owner_type='service_account' AND f.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE COALESCE(f.parent_folder_id,'')= @parent_folder_id::text
ORDER BY f.title
LIMIT 51;

-- name: SearchFoldersByTitle :many
-- The folders whose title matches, where the principal has at least min_role
-- ('' is any role). The role is the one of ListFolderAccessChain: a role on a
-- folder gives at most @inherited_rank (editor) on its subfolders, ownership
-- too, and a grant to anyone counts. A rank is the place of the role in
-- @role_order (repo.RoleOrder), from 1; the owner has the last.
WITH RECURSIVE accessible(id, rank, listed, depth) AS (
  SELECT f.id, cardinality(@role_order::text[]), true, 1 FROM folders f WHERE f.owner_type= @principal_type AND f.owner_id= @principal_id
  UNION
  SELECT g.resource_id, array_position(@role_order::text[], g.role), true, 1
  FROM resource_grants g
  WHERE g.resource_type='folder' AND g.revoked_at IS NULL
    AND array_position(@role_order::text[], g.role) IS NOT NULL
    AND ((g.principal_type= @principal_type AND g.principal_id= @principal_id)
      OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[]))
      OR g.principal_type='anyone')
  UNION ALL
  SELECT c.id, LEAST(a.rank, @inherited_rank::int), a.listed, a.depth+1 FROM folders c JOIN accessible a ON c.parent_folder_id = a.id WHERE a.depth < 20
)
SELECT f.id, f.title, f.owner_type, f.owner_id,
       COALESCE(f.parent_folder_id,'') AS parent_folder_id, f.personal,
       COALESCE(u.name,sa.name,'') AS owner_name, COALESCE(u.email,'') AS owner_email
FROM folders f
JOIN (SELECT id, max(rank) AS rank FROM accessible GROUP BY id HAVING bool_or(listed)) a ON f.id = a.id
LEFT JOIN users u ON f.owner_type='user' AND f.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON f.owner_type='service_account' AND f.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE f.title ILIKE '%' || @query::text || '%'
  AND a.rank >= COALESCE(array_position(@role_order::text[], @min_role::text), 0)
ORDER BY f.title, f.id
LIMIT @row_limit;

-- name: FolderMayBroadenAccess :one
-- Whether placing content of the given owner inside the folder may broaden
-- who can see that content: the folder or one of its ancestors carries an
-- active grant or has another owner, whose ownership cascades as editor.
WITH RECURSIVE anc(fid, depth) AS (
  SELECT @folder_id::text, 1
  UNION ALL
  SELECT f.parent_folder_id, a.depth+1 FROM folders f JOIN anc a ON f.id=a.fid WHERE f.parent_folder_id IS NOT NULL AND a.depth < 20
)
SELECT (EXISTS(
  SELECT 1 FROM resource_grants g
  JOIN anc ON g.resource_id=anc.fid
  WHERE g.resource_type='folder' AND g.revoked_at IS NULL
) OR EXISTS(
  SELECT 1 FROM folders f
  JOIN anc ON f.id=anc.fid
  WHERE (f.owner_type, f.owner_id) <> (@owner_type::text, @owner_id::text)
))::bool AS may_broaden;

-- name: RecordFolderWorkspaceEntry :exec
INSERT INTO folder_workspace_entries(folder_id,principal_type,principal_id,last_opened_at)
VALUES(@folder_id,@principal_type,@principal_id,now())
ON CONFLICT (folder_id,principal_type,principal_id) DO UPDATE SET last_opened_at=now();

-- name: ListFolderAccessChain :many
-- A folder's ancestor chain (root first, the folder itself last) annotated
-- with the principal's access at each level, resolved in one round trip. A
-- grant on a folder applies to it and everything below it, so the strongest
-- grant for chain element X is taken over X and all of X's ancestors
-- (chain elements with depth >= X's). A grant on a folder above X gives at
-- most @inherited_rank (editor), and so does the owner of a folder above X:
-- admin and ownership are for the folder itself. A rank is the place of the
-- role in @role_order (repo.RoleOrder), from 1.
WITH RECURSIVE chain(id, title, parent_folder_id, owner_type, owner_id, personal, depth) AS (
  SELECT f.id, f.title, f.parent_folder_id, f.owner_type, f.owner_id, f.personal, 0
  FROM folders f WHERE f.id= @folder_id
  UNION ALL
  SELECT f.id, f.title, f.parent_folder_id, f.owner_type, f.owner_id, f.personal, c.depth+1
  FROM folders f JOIN chain c ON f.id=c.parent_folder_id
  WHERE c.depth < 64
)
SELECT c.id, c.title, c.personal,
       (c.owner_type= @principal_type::text AND c.owner_id= @principal_id::text)::bool AS is_owner,
       GREATEST(
         COALESCE((
           SELECT max(CASE WHEN gc.depth > c.depth
                           THEN LEAST(COALESCE(array_position(@role_order::text[], g.role), 0), @inherited_rank::int)
                           ELSE COALESCE(array_position(@role_order::text[], g.role), 0) END)
           FROM resource_grants g
           JOIN chain gc ON g.resource_id=gc.id
           WHERE gc.depth >= c.depth
             AND g.resource_type='folder' AND g.revoked_at IS NULL
             AND ((g.principal_type= @principal_type::text AND g.principal_id= @principal_id::text)
               OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[]))
               OR g.principal_type='anyone')
         ), 0),
         CASE WHEN EXISTS (
           SELECT 1 FROM chain oc
           WHERE oc.depth > c.depth
             AND oc.owner_type= @principal_type::text AND oc.owner_id= @principal_id::text
         ) THEN @inherited_rank::int ELSE 0 END
       )::int AS grant_rank
FROM chain c
ORDER BY c.depth DESC;

-- name: LockRootFolderOwner :one
-- The owner of a folder at the top, locked for a change of owner. No row when
-- the folder does not exist or is not at the top.
SELECT owner_type, owner_id FROM folders WHERE id= @id AND parent_folder_id IS NULL FOR UPDATE;

-- name: UpdateFolderOwner :exec
UPDATE folders SET owner_type= @owner_type, owner_id= @owner_id, updated_at=now() WHERE id= @id;

-- name: RevokeFolderGrantsOfPrincipal :exec
UPDATE resource_grants SET revoked_at=now()
WHERE resource_id= @resource_id AND principal_type= @principal_type AND principal_id= @principal_id AND revoked_at IS NULL;

-- name: InsertFolderOwnerChange :exec
INSERT INTO folder_owner_changes(id,folder_id,from_type,from_id,to_type,to_id,changed_by_type,changed_by_id)
VALUES(@id,@folder_id,@from_type,@from_id,@to_type,@to_id,@changed_by_type,@changed_by_id);

-- name: ListFolderOwnerChanges :many
SELECT id, from_type, from_id, to_type, to_id, changed_by_type, changed_by_id, changed_at
FROM folder_owner_changes WHERE folder_id= @folder_id ORDER BY changed_at;

-- name: ListProjects :many
-- The shared projects (folders at the top but My project of each person)
-- that the principal can open, with the
-- role of the principal, the members, the documents in each and the time of
-- the last change. A rank is the place of the role in @role_order
-- (repo.RoleOrder), from 1; the owner has the last. A project shared with
-- anyone is listed for everyone. members counts the owner and each other
-- principal of a grant, not anyone.
WITH RECURSIVE visible AS (
  SELECT f.id, f.title, f.owner_type, f.owner_id, f.updated_at,
         CASE WHEN f.owner_type= @principal_type::text AND f.owner_id= @principal_id::text
              THEN cardinality(@role_order::text[])
              ELSE COALESCE((
                SELECT max(array_position(@role_order::text[], g.role))
                FROM resource_grants g
                WHERE g.resource_type='folder' AND g.resource_id=f.id AND g.revoked_at IS NULL
                  AND ((g.principal_type= @principal_type::text AND g.principal_id= @principal_id::text)
                    OR (g.principal_type='google_group' AND g.principal_id=ANY(@google_group_ids::text[]))
                    OR g.principal_type='anyone')
              ), 0) END AS rank
  FROM folders f
  WHERE f.parent_folder_id IS NULL AND NOT f.personal
), tree(project_id, folder_id, depth) AS (
  SELECT v.id, v.id, 1 FROM visible v WHERE v.rank > 0
  UNION ALL
  SELECT t.project_id, f.id, t.depth+1 FROM folders f JOIN tree t ON f.parent_folder_id=t.folder_id WHERE t.depth < 64
), stats AS (
  SELECT t.project_id, count(d.id)::int AS documents, max(d.updated_at) AS last_document
  FROM tree t LEFT JOIN documents d ON d.parent_folder_id=t.folder_id
  GROUP BY t.project_id
)
SELECT v.id, v.title, v.owner_type, v.owner_id,
       COALESCE(u.name,sa.name,'') AS owner_name, COALESCE(u.email,'') AS owner_email,
       v.rank::int AS role_rank,
       (1 + (SELECT count(*) FROM (
          SELECT DISTINCT g.principal_type, g.principal_id FROM resource_grants g
          WHERE g.resource_type='folder' AND g.resource_id=v.id AND g.revoked_at IS NULL
            AND g.principal_type <> 'anyone'
            AND NOT (g.principal_type=v.owner_type AND g.principal_id=v.owner_id)
        ) m))::int AS members,
       EXISTS(
         SELECT 1 FROM resource_grants g
         WHERE g.resource_type='folder' AND g.resource_id=v.id AND g.revoked_at IS NULL AND g.principal_type='anyone'
       )::bool AS everyone,
       COALESCE(s.documents, 0)::int AS documents,
       GREATEST(v.updated_at, COALESCE(s.last_document, v.updated_at))::timestamptz AS last_updated
FROM visible v
JOIN stats s ON s.project_id=v.id
LEFT JOIN users u ON v.owner_type='user' AND v.owner_id=u.id
-- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
LEFT JOIN service_accounts sa -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
  -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type, not a Google credential.
  ON v.owner_type='service_account' AND v.owner_id=sa.id -- nosemgrep: detected-google-gcm-service-account - bochord-native principal type/table, not a Google credential.
WHERE v.rank > 0
ORDER BY lower(v.title), v.id;

-- name: EnsurePersonalFolder :exec
-- Makes My project of the person, unless they have it.
INSERT INTO folders(id,title,owner_type,owner_id,personal)
VALUES(@id,@title,'user',@user_id,true)
ON CONFLICT (owner_id) WHERE personal DO NOTHING;

-- name: GetPersonalFolderID :one
SELECT id FROM folders WHERE personal AND owner_id= @user_id;
