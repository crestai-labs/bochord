package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"text/tabwriter"

	"github.com/crestai-labs/bochord/api/internal/repo"
	pgrepo "github.com/crestai-labs/bochord/api/internal/repo/postgres"
)

const usersUsage = `usage: bochord-server users <command>

  list                    list users: email, id, status
  disable <email>         disable the user and revoke their sessions and tokens
  enable <email>          enable a disabled user
  revoke-sessions <email> revoke the user's sessions and tokens without disabling

The commands connect to DATABASE_URL directly.`

// errUsage marks a command line that names no command or the wrong arguments.
var errUsage = errors.New("usage")

// userAdmin is what the users command needs of the store.
type userAdmin interface {
	ListUserStatuses(ctx context.Context) ([]pgrepo.UserStatus, error)
	DisableUser(ctx context.Context, email string) (pgrepo.UserRevocation, error)
	EnableUser(ctx context.Context, email string) error
	RevokeUserSessions(ctx context.Context, email string) (pgrepo.UserRevocation, error)
}

// runCommand runs an operator command (os.Args after the program name) and
// returns the process exit code: 0 on success, 1 on failure, 2 on bad usage.
func runCommand(ctx context.Context, args []string, stdout, stderr io.Writer) int {
	usage := usersUsage
	switch args[0] {
	case "users":
	case "docs":
		usage = docsUsage
	default:
		_, _ = fmt.Fprintf(stderr, "unknown command %q\n%s\n\n%s\n", args[0], usersUsage, docsUsage)
		return 2
	}
	databaseURL, err := requiredEnv("DATABASE_URL")
	if err != nil {
		_, _ = fmt.Fprintln(stderr, err)
		return 1
	}
	store, err := pgrepo.Connect(ctx, databaseURL)
	if err != nil {
		_, _ = fmt.Fprintln(stderr, err)
		return 1
	}
	defer store.Close()
	if args[0] == "docs" {
		err = docsCommand(ctx, store, args[1:], stdout)
	} else {
		err = usersCommand(ctx, store, args[1:], stdout)
	}
	switch {
	case errors.Is(err, errUsage):
		_, _ = fmt.Fprintln(stderr, usage)
		return 2
	case err != nil:
		_, _ = fmt.Fprintln(stderr, err)
		return 1
	}
	return 0
}

func usersCommand(ctx context.Context, store userAdmin, args []string, out io.Writer) error {
	var command, email string
	for i, arg := range args {
		switch i {
		case 0:
			command = arg
		case 1:
			email = arg
		default:
			return errUsage
		}
	}
	// list takes no email; the other commands take one.
	if (command == "list") != (len(args) == 1) {
		return errUsage
	}
	var (
		revoked pgrepo.UserRevocation
		message string
		err     error
	)
	switch command {
	case "list":
		return listUsers(ctx, store, out)
	case "disable":
		revoked, err = store.DisableUser(ctx, email)
		message = fmt.Sprintf("disabled %s; revoked sessions, %d CLI tokens, %d MCP grants", email, revoked.CLICredentials, revoked.OAuthGrants)
	case "enable":
		err = store.EnableUser(ctx, email)
		message = "enabled " + email
	case "revoke-sessions":
		revoked, err = store.RevokeUserSessions(ctx, email)
		message = fmt.Sprintf("revoked sessions of %s, %d CLI tokens, %d MCP grants", email, revoked.CLICredentials, revoked.OAuthGrants)
	default:
		return errUsage
	}
	if errors.Is(err, repo.ErrNotFound) {
		return fmt.Errorf("no user has the email %s", email)
	}
	if err != nil {
		return err
	}
	_, err = fmt.Fprintln(out, message)
	return err
}

func listUsers(ctx context.Context, store userAdmin, out io.Writer) error {
	users, err := store.ListUserStatuses(ctx)
	if err != nil {
		return err
	}
	w := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	_, _ = fmt.Fprintln(w, "EMAIL\tID\tSTATUS")
	for _, u := range users {
		status := "active"
		if u.Disabled {
			status = "disabled"
		}
		_, _ = fmt.Fprintf(w, "%s\t%s\t%s\n", u.Email, u.ID, status)
	}
	return w.Flush()
}
