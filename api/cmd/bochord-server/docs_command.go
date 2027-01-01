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

const docsUsage = `usage: bochord-server docs <command>

  scripts                  list the documents whose scripts may run
  allow-scripts <doc_id>   let the scripts of the document run
  deny-scripts <doc_id>    render the document without its scripts

With BOCHORD_RENDER_SCRIPTS=per-document (the default), a document renders
without its scripts until allow-scripts names it.
The commands connect to DATABASE_URL directly.`

// scriptAdmin is what the docs command needs of the store.
type scriptAdmin interface {
	ListDocumentsWithScripts(ctx context.Context) ([]pgrepo.ScriptDocument, error)
	SetDocumentScriptsAllowed(ctx context.Context, docID string, allowed bool) error
}

func docsCommand(ctx context.Context, store scriptAdmin, args []string, out io.Writer) error {
	switch {
	case len(args) == 1 && args[0] == "scripts": //nolint:gosec // G602: the case checks len(args) first.
		docs, err := store.ListDocumentsWithScripts(ctx)
		if err != nil {
			return err
		}
		w := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		_, _ = fmt.Fprintln(w, "ID\tTITLE")
		for _, d := range docs {
			_, _ = fmt.Fprintf(w, "%s\t%s\n", d.ID, d.Title)
		}
		return w.Flush()
	case len(args) == 2 && (args[0] == "allow-scripts" || args[0] == "deny-scripts"): //nolint:gosec // G602: the case checks len(args) first.
		allowed := args[0] == "allow-scripts" //nolint:gosec // G602: the case checks len(args) first.
		err := store.SetDocumentScriptsAllowed(ctx, args[1], allowed)
		if errors.Is(err, repo.ErrNotFound) {
			return fmt.Errorf("no document has the ID %s", args[1])
		}
		if err != nil {
			return err
		}
		message := "scripts of " + args[1] + " may run"
		if !allowed {
			message = args[1] + " renders without its scripts"
		}
		_, err = fmt.Fprintln(out, message)
		return err
	}
	return errUsage
}
