package repo

import (
	"errors"

	"github.com/crestai-labs/bochord/api/internal/auth"
)

// The administration of the deployment (/v1/admin). An administrator sees who
// can reach what, never what is in it: none of these carries the title of a
// document that the administrator may not read, the name of a folder below a
// project, a body or a comment.

// AdminUser is a row of the administrators' list of users.
type AdminUser struct {
	ID    string `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
	// FirstLoginAt and LastLoginAt are empty for someone who never signed in,
	// as a person whom a document was shared with before.
	FirstLoginAt string `json:"first_login_at,omitempty"`
	LastLoginAt  string `json:"last_login_at,omitempty"`
	Disabled     bool   `json:"disabled"`
	DisabledAt   string `json:"disabled_at,omitempty"`
	// Admin marks an administrator of the deployment.
	Admin bool `json:"admin"`
	// Projects counts the shared projects that the user owns.
	Projects        int `json:"projects"`
	ServiceAccounts int `json:"service_accounts"`
}

// AdminServiceAccount is a row of the administrators' list of bots.
type AdminServiceAccount struct {
	ID        string      `json:"id"`
	Name      string      `json:"name"`
	Owner     AdminPerson `json:"owner"`
	CreatedAt string      `json:"created_at"`
	Disabled  bool        `json:"disabled"`
	// AdminDisabled marks a bot that an administrator stopped; Disabled
	// without it, one that its owner stopped.
	AdminDisabled bool   `json:"admin_disabled"`
	LastUsedAt    string `json:"last_used_at,omitempty"`
}

// AdminPerson names a person in the administration.
type AdminPerson struct {
	ID       string `json:"id"`
	Email    string `json:"email"`
	Name     string `json:"name"`
	Disabled bool   `json:"disabled"`
}

// AdminAction is a record of what an administrator did.
type AdminAction struct {
	ID    string      `json:"id"`
	Actor AdminPerson `json:"actor"`
	// Action is one of the AdminAction* constants.
	Action     string `json:"action"`
	TargetType string `json:"target_type"`
	TargetID   string `json:"target_id"`
	// TargetLabel names the target when the action was taken: the email of a
	// user, the address of a bot, the name of a project, or the ID of a
	// document.
	TargetLabel string `json:"target_label"`
	Detail      string `json:"detail,omitempty"`
	At          string `json:"at"`
}

const (
	AdminActionDisableUser           = "user.disable"
	AdminActionEnableUser            = "user.enable"
	AdminActionDisableServiceAccount = "service_account.disable"
	AdminActionEnableServiceAccount  = "service_account.enable"
)

const (
	AdminActionTransferProject = "project.transfer"
	AdminActionAllowScripts    = "scripts.allow"
	AdminActionRevokeScripts   = "scripts.revoke"
)

// AdminPrincipal names a person or a bot in the administration.
type AdminPrincipal struct {
	Type     auth.PrincipalType `json:"type"`
	ID       string             `json:"id"`
	Email    string             `json:"email,omitempty"`
	Name     string             `json:"name"`
	Disabled bool               `json:"disabled"`
}

// AdminProject is a row of the administrators' list of projects. Of My
// project of a person, it tells only that it exists and how many documents
// it holds.
type AdminProject struct {
	ID string `json:"id"`
	// Title is empty for My project.
	Title    string         `json:"title,omitempty"`
	Personal bool           `json:"personal"`
	Owner    AdminPrincipal `json:"owner"`
	// Members counts the owner and each principal of a grant on the project,
	// not anyone; Everyone tells whether anyone has a grant.
	Members     int    `json:"members,omitempty"`
	Everyone    bool   `json:"everyone"`
	Documents   int    `json:"documents"`
	LastUpdated string `json:"last_updated,omitempty"`
}

// AdminMember is a principal with a role on a project.
type AdminMember struct {
	Principal AdminPrincipal `json:"principal"`
	Role      Role           `json:"role"`
}

// AdminScript is a document whose scripts may run. Title is set only when
// the administrator may read the document (Readable).
type AdminScript struct {
	DocumentID string `json:"document_id"`
	Readable   bool   `json:"readable"`
	Title      string `json:"title,omitempty"`
	// Project holds the document. Its title is empty for My project.
	ProjectID       string         `json:"project_id"`
	ProjectTitle    string         `json:"project_title,omitempty"`
	ProjectPersonal bool           `json:"project_personal"`
	Owner           AdminPrincipal `json:"owner"`
	// AllowedAt is empty for a document allowed before the time was kept.
	AllowedAt string `json:"allowed_at,omitempty"`
}

// ErrOwnerActive refuses to move a project away from an owner who is not
// stopped.
var ErrOwnerActive = errors.New("owner active")
