package main

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"

	pgrepo "github.com/crestai-labs/bochord/api/internal/repo/postgres"
	"github.com/crestai-labs/bochord/api/internal/testdb"
)

func TestUsersCommand(t *testing.T) {
	ctx := context.Background()
	store, err := pgrepo.Connect(ctx, testdb.New(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	if _, err := store.UpsertGoogleUser(ctx, "usr_a", "a@example.com", "A", "sub-a", ""); err != nil {
		t.Fatal(err)
	}
	if _, err := store.CreateCLICredential(ctx, "usr_a", "laptop", "hash-a"); err != nil {
		t.Fatal(err)
	}

	run := func(args ...string) (string, error) {
		var out bytes.Buffer
		err := usersCommand(ctx, store, args, &out)
		return out.String(), err
	}
	for _, step := range []struct {
		args []string
		want string
	}{
		{[]string{"list"}, "EMAIL          ID     STATUS\na@example.com  usr_a  active\n"},
		{[]string{"disable", "a@example.com"}, "disabled a@example.com; revoked sessions, 1 CLI tokens, 0 MCP grants\n"},
		{[]string{"list"}, "EMAIL          ID     STATUS\na@example.com  usr_a  disabled\n"},
		{[]string{"enable", "a@example.com"}, "enabled a@example.com\n"},
		{[]string{"revoke-sessions", "a@example.com"}, "revoked sessions of a@example.com, 0 CLI tokens, 0 MCP grants\n"},
		{[]string{"list"}, "EMAIL          ID     STATUS\na@example.com  usr_a  active\n"},
	} {
		got, err := run(step.args...)
		if err != nil || got != step.want {
			t.Fatalf("users %s = (%q, %v), want %q", strings.Join(step.args, " "), got, err, step.want)
		}
	}

	if _, err := run("disable", "nobody@example.com"); err == nil || err.Error() != "no user has the email nobody@example.com" {
		t.Fatalf("unknown email: err = %v", err)
	}
	for _, args := range [][]string{{}, {"disable"}, {"list", "extra"}, {"delete", "a@example.com"}} {
		if _, err := run(args...); !errors.Is(err, errUsage) {
			t.Fatalf("users %q: err = %v, want errUsage", args, err)
		}
	}
}

func TestRunCommandRejectsUnknownCommands(t *testing.T) {
	var stderr bytes.Buffer
	if code := runCommand(context.Background(), []string{"serve"}, &bytes.Buffer{}, &stderr); code != 2 {
		t.Fatalf("exit code = %d, want 2", code)
	}
	if !strings.Contains(stderr.String(), "usage: bochord-server users") {
		t.Fatalf("stderr = %q, want the usage", stderr.String())
	}
}
