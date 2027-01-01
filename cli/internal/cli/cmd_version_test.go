package cli

import "testing"

func TestVersionFlagMatchesVersionCommand(t *testing.T) {
	oldVersion, oldCommit := Version, Commit
	t.Cleanup(func() { Version, Commit = oldVersion, oldCommit })
	Version, Commit = "v1.2.3", "abc1234"

	for _, extra := range [][]string{nil, {"--json"}} {
		flag, err := Execute(append([]string{"--version"}, extra...))
		if err != nil {
			t.Fatal(err)
		}
		command, err := Execute(append([]string{"version"}, extra...))
		if err != nil {
			t.Fatal(err)
		}
		if flag != command {
			t.Errorf("%v: --version printed %q, version printed %q", extra, flag, command)
		}
		if extra == nil && flag != "bochord v1.2.3 (abc1234)\n" {
			t.Errorf("--version printed %q", flag)
		}
	}
}
