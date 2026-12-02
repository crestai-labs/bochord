-- Operator commands (slashdocs-server users ...) that lock users out.

-- name: ListUsersForOperator :many
SELECT id, email, (disabled_at IS NOT NULL)::bool AS disabled FROM users ORDER BY email;

-- name: SetUserDisabled :exec
UPDATE users SET disabled_at = COALESCE(disabled_at, now()) WHERE id = $1;

-- name: SetUserEnabled :exec
UPDATE users SET disabled_at = NULL WHERE id = $1;

-- name: RevokeUserSessions :exec
UPDATE users SET sessions_valid_after = now() WHERE id = $1;

-- name: RevokeAllCLICredentials :execrows
UPDATE cli_credentials SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;

-- name: DeleteUserOAuthGrants :execrows
-- MCP refresh tokens, and the CLI and MCP authorization codes not yet
-- exchanged. Both carry the user id in the state.
DELETE FROM oauth_states
WHERE state_json->>'UserID' = @user_id::text
  AND (kind = 'cli_code' OR (kind = 'state' AND id LIKE 'mcp_refresh:%'));
