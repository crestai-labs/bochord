package server

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/repo"
)

const (
	maxKVKeyBytes     = 128
	maxKVValueBytes   = 64 * 1024
	maxKVPatchBytes   = 256 * 1024
	maxKVPatchChanges = 256
)

// ListDocumentKV godoc
// @Summary List the key-value data of a document
// @Description Deprecated: the key-value data is planned for removal.
// @Deprecated
// @Tags kv
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Success 200 {object} repo.DocumentKVSnapshot
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Router /v1/documents/{id}/kv [get]
func (h handlers) listDocumentKV(c *gin.Context) {
	docID := c.Param("id")
	if !h.needDocRole(c, docID, repo.RoleViewer) {
		return
	}
	out, err := h.deps.repository.ListDocumentKV(c.Request.Context(), docID)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, out)
}

// PatchDocumentKV godoc
// @Summary Change the key-value data of a document
// @Deprecated
// @Description Deprecated: the key-value data is planned for removal.
// @Description Sets and deletes keys together. A key has 1 to 128 characters of A-Z, a-z, 0-9, dot, underscore, colon and hyphen, and a value is any JSON of at most 64 KiB. A null value deletes the key. A request has at most 256 keys and 256 KiB. The caller needs the editor role.
// @Tags kv
// @Security bearerAuth
// @Security cookieAuth
// @Param id path string true "Document ID"
// @Param body body object{set=map[string]any,delete=[]string} true "The values to set by key, and the keys to delete"
// @Success 200 {object} repo.DocumentKVPatchResult
// @Failure 400 {object} errorEnvelope
// @Failure 403 {object} errorEnvelope
// @Failure 404 {object} errorEnvelope
// @Failure 413 {object} errorEnvelope
// @Router /v1/documents/{id}/kv [patch]
func (h handlers) patchDocumentKV(c *gin.Context) {
	docID := c.Param("id")
	if !h.needDocRole(c, docID, repo.RoleEditor) {
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxKVPatchBytes+1)
	var in struct {
		Set    map[string]json.RawMessage `json:"set"`
		Delete []string                   `json:"delete"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		if errors.Is(err, io.ErrUnexpectedEOF) || strings.Contains(err.Error(), "http: request body too large") {
			c.JSON(http.StatusRequestEntityTooLarge, errorResponse("payload_too_large", "KV patch exceeds 256 KiB", nil))
			return
		}
		badRequest(c, "invalid KV patch")
		return
	}
	set, deleteKeys, ok := normalizeKVPatch(c, in.Set, in.Delete)
	if !ok {
		return
	}
	out, err := h.deps.repository.PatchDocumentKV(c.Request.Context(), docID, set, deleteKeys, *current(c))
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			notFound(c)
			return
		}
		internalErr(c, err)
		return
	}
	c.JSON(http.StatusOK, out)
}

func normalizeKVPatch(c *gin.Context, inSet map[string]json.RawMessage, inDelete []string) (map[string]json.RawMessage, []string, bool) {
	set := map[string]json.RawMessage{}
	deleteSeen := map[string]bool{}
	var deleteKeys []string
	for key, raw := range inSet {
		if !validKVKey(key) {
			badRequest(c, "invalid KV key")
			return nil, nil, false
		}
		if isJSONNull(raw) {
			if !deleteSeen[key] {
				deleteSeen[key] = true
				deleteKeys = append(deleteKeys, key)
			}
			continue
		}
		if len(raw) > maxKVValueBytes {
			c.JSON(http.StatusRequestEntityTooLarge, errorResponse("payload_too_large", "KV value exceeds 64 KiB", nil))
			return nil, nil, false
		}
		set[key] = append(json.RawMessage(nil), raw...)
	}
	for _, key := range inDelete {
		if !validKVKey(key) {
			badRequest(c, "invalid KV key")
			return nil, nil, false
		}
		delete(set, key)
		if !deleteSeen[key] {
			deleteSeen[key] = true
			deleteKeys = append(deleteKeys, key)
		}
	}
	if len(set)+len(deleteKeys) > maxKVPatchChanges {
		c.JSON(http.StatusRequestEntityTooLarge, errorResponse("payload_too_large", "KV patch has too many keys", nil))
		return nil, nil, false
	}
	return set, deleteKeys, true
}

func isJSONNull(raw json.RawMessage) bool {
	return strings.EqualFold(strings.TrimSpace(string(raw)), "null")
}

func validKVKey(key string) bool {
	if key == "" || len(key) > maxKVKeyBytes {
		return false
	}
	for _, r := range key {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			continue
		}
		switch r {
		case '.', '_', ':', '-':
			continue
		default:
			return false
		}
	}
	return true
}
