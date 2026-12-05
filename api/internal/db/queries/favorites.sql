-- name: ListFavorites :many
SELECT resource_type, resource_id FROM favorites WHERE principal_type= @principal_type AND principal_id= @principal_id
ORDER BY favorited_at DESC, resource_id;

-- name: PutFavorite :exec
INSERT INTO favorites(principal_type,principal_id,resource_type,resource_id)
VALUES(@principal_type,@principal_id,@resource_type,@resource_id)
ON CONFLICT DO NOTHING;

-- name: DeleteFavorite :exec
DELETE FROM favorites WHERE principal_type= @principal_type AND principal_id= @principal_id AND resource_type= @resource_type AND resource_id= @resource_id;
