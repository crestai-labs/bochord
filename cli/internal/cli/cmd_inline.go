package cli

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"

	"github.com/spf13/cobra"
)

// inlineCmd makes one self-contained HTML file from a file that names local
// stylesheets, images and scripts. It talks to no server.
func inlineCmd(out io.Writer) *cobra.Command {
	var output, linksFile string
	cmd := &cobra.Command{
		Use:   "inline <file.html>",
		Short: "Put the local stylesheets, images and scripts of an HTML file into the file",
		Long: `Put the local stylesheets, images and scripts of an HTML file into the file,
so that it can be a bochord document. A document is one HTML file, and by
default a server renders it without its scripts and without loads from hosts
that the server does not allow.

Only files in the directory of the HTML file, or below it, are read.
--links names a JSON object that maps a linked page to its new URL:
  {"domestic.html": "https://docs.example.com/app/d/doc_abc"}
The fragment of a link (#s8) is kept.

Warnings go to stderr: URLs on other hosts that the file still loads, local
files left as they were, and scripts, which run only when the operator allowed
them for the document.`,
		Example: "  bochord inline report/index.html -o /tmp/index.html\n  bochord docs push doc_… /tmp/index.html",
		Args:    cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			src, err := os.ReadFile(args[0])
			if err != nil {
				return err
			}
			var links map[string]string
			if linksFile != "" {
				b, err := os.ReadFile(linksFile) //nolint:gosec // G304: the user names the file with --links.
				if err != nil {
					return err
				}
				if err := json.Unmarshal(b, &links); err != nil {
					return usageError{fmt.Errorf("--links %s: want a JSON object of page to URL: %w", linksFile, err)}
				}
			}
			html, report, err := inlineHTML(src, filepath.Dir(args[0]), links)
			if err != nil {
				return err
			}
			warn := cmd.ErrOrStderr()
			for _, s := range report.Skipped {
				_, _ = fmt.Fprintln(warn, "Left as it was: "+s)
			}
			for _, u := range report.Remote {
				_, _ = fmt.Fprintln(warn, "Still loads from another host: "+u)
			}
			if report.Scripts > 0 {
				_, _ = fmt.Fprintf(warn, "Has %d scripts or event handlers. They run only when the operator allowed scripts for the document.\n", report.Scripts)
			}
			if output == "" || output == "-" {
				_, err = out.Write(html)
				return err
			}
			return os.WriteFile(output, html, 0o600)
		},
	}
	cmd.Flags().StringVarP(&output, "output", "o", "", "write to this file (default: stdout)")
	cmd.Flags().StringVar(&linksFile, "links", "", "JSON file that maps a linked page to its new URL")
	return cmd
}
