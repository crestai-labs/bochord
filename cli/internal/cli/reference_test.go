package cli

import (
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"testing"

	"github.com/spf13/cobra"
)

var updateReference = flag.Bool("update", false, "rewrite docs/cli/commands.md")

// TestCommandReference keeps docs/cli/commands.md the same as the commands of
// the CLI. `make cli-reference` rewrites the file.
func TestCommandReference(t *testing.T) {
	const path = "../../../docs/cli/commands.md"
	want := commandReference(newRoot(&globals{}, io.Discard))
	if *updateReference {
		if err := os.WriteFile(path, []byte(want), 0o600); err != nil {
			t.Fatal(err)
		}
		return
	}
	got, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if string(got) != want {
		t.Error("docs/cli/commands.md is out of date: run `make cli-reference`")
	}
}

// commandReference has one section for each command under the root, and in it
// one for each subcommand that does something.
func commandReference(root *cobra.Command) string {
	var b strings.Builder
	b.WriteString("# Commands\n\n<!-- Generated from the CLI by `make cli-reference`. Do not edit. -->\n\n")
	b.WriteString("Every command of the `bochord` CLI, as `bochord <command> --help` prints it.\n\n## Global flags\n\nAll commands take these flags.\n\n")
	writeTextBlock(&b, root.PersistentFlags().FlagUsages())
	for _, cmd := range root.Commands() {
		fmt.Fprintf(&b, "\n## %s\n\n%s.\n", cmd.CommandPath(), cmd.Short)
		writeCommands(&b, cmd, true)
	}
	return b.String()
}

func writeCommands(b *strings.Builder, cmd *cobra.Command, top bool) {
	if cmd.HasSubCommands() {
		for _, sub := range cmd.Commands() {
			writeCommands(b, sub, false)
		}
		return
	}
	if !top {
		fmt.Fprintf(b, "\n### %s\n\n%s.\n", cmd.CommandPath(), cmd.Short)
	}
	var text strings.Builder
	if cmd.Long != "" {
		text.WriteString(strings.TrimSpace(cmd.Long) + "\n\n")
	}
	text.WriteString("Usage:\n  " + cmd.UseLine() + "\n")
	if cmd.Example != "" {
		text.WriteString("\nExamples:\n" + cmd.Example + "\n")
	}
	if flags := cmd.NonInheritedFlags(); flags.HasAvailableFlags() {
		text.WriteString("\nFlags:\n" + flags.FlagUsages())
	}
	b.WriteString("\n")
	writeTextBlock(b, text.String())
}

func writeTextBlock(b *strings.Builder, text string) {
	b.WriteString("```text\n" + strings.Trim(text, "\n") + "\n```\n")
}
