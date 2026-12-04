package main

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/auth"
	pgrepo "github.com/crestai-labs/bochord/api/internal/repo/postgres"
	"github.com/crestai-labs/bochord/api/internal/testdb"
)

func TestDocsCommand(t *testing.T) {
	ctx := context.Background()
	store, err := pgrepo.Connect(ctx, testdb.New(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	owner, err := store.UpsertGoogleUser(ctx, "usr_a", "a@example.com", "A", "sub-a", "")
	if err != nil {
		t.Fatal(err)
	}
	doc, _, err := store.CreateDocument(ctx, auth.Principal{Type: owner.Type, ID: owner.ID}, "Chart", "", []byte("<p>x</p>"))
	if err != nil {
		t.Fatal(err)
	}
	if allowed, err := store.DocumentScriptsAllowed(ctx, doc.ID); err != nil || allowed {
		t.Fatalf("new document: scripts allowed = (%v, %v), want false", allowed, err)
	}

	run := func(args ...string) (string, error) {
		var out bytes.Buffer
		err := docsCommand(ctx, store, args, &out)
		return out.String(), err
	}
	for _, step := range []struct {
		args []string
		want string
	}{
		{[]string{"scripts"}, "ID  TITLE\n"},
		{[]string{"allow-scripts", doc.ID}, "scripts of " + doc.ID + " may run\n"},
		{[]string{"scripts"}, "ID" + strings.Repeat(" ", len(doc.ID)) + "TITLE\n" + doc.ID + "  Chart\n"},
		{[]string{"deny-scripts", doc.ID}, doc.ID + " renders without its scripts\n"},
		{[]string{"scripts"}, "ID  TITLE\n"},
	} {
		got, err := run(step.args...)
		if err != nil || got != step.want {
			t.Fatalf("docs %s = (%q, %v), want %q", strings.Join(step.args, " "), got, err, step.want)
		}
	}
	if allowed, _ := store.DocumentScriptsAllowed(ctx, doc.ID); allowed {
		t.Fatal("scripts still allowed after deny-scripts")
	}

	if _, err := run("allow-scripts", "doc_missing"); err == nil || err.Error() != "no document has the ID doc_missing" {
		t.Fatalf("allow-scripts of a missing document: %v", err)
	}
	for _, args := range [][]string{{}, {"allow-scripts"}, {"scripts", "x"}, {"other", "x"}} {
		if _, err := run(args...); !errors.Is(err, errUsage) {
			t.Fatalf("docs %v: err = %v, want usage", args, err)
		}
	}
}

func TestRenderScriptsPerDocument(t *testing.T) {
	for value, want := range map[string]bool{"": true, "per-document": true, "allow": false} {
		if got, err := renderScriptsPerDocument(value); err != nil || got != want {
			t.Errorf("renderScriptsPerDocument(%q) = (%v, %v), want %v", value, got, err, want)
		}
	}
	if _, err := renderScriptsPerDocument("deny"); err == nil {
		t.Error("renderScriptsPerDocument(\"deny\") did not fail")
	}
}
