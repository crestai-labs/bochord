package repo

// The administration of the deployment (/v1/admin). An administrator sees who
// can reach what, never what is in it: none of these carries the title of a
// document, the name of a folder below a project, a body or a comment.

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
