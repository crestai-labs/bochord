package notifications

import (
	"net/url"
	"strings"
)

// CommentURL opens the document at a comment.
func CommentURL(origin, documentID, commentID string) string {
	return DocumentURL(origin, documentID) + "?" + url.Values{"comment": {commentID}}.Encode()
}

// DocumentURL is the address of a document in the web app.
func DocumentURL(origin, documentID string) string {
	return strings.TrimRight(origin, "/") + "/app/d/" + url.PathEscape(documentID)
}
