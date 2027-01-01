# CLI installation for users

Once you've shipped a release, users (and their agents) install the CLI
with:

```bash
curl -fsSL https://bochord.example.com/install.sh | sh
bochord auth login https://bochord.example.com
```

The installer replaces an existing install in place. Otherwise it uses the
first writable directory that is already on `PATH` from `~/.local/bin`,
`~/bin`, and `/usr/local/bin`, so `bochord` works in the same terminal. If
none of them is on `PATH`, it installs to `~/.local/bin` and adds that
directory to the shell profile for new terminals. For a system install, run
`curl -fsSL https://bochord.example.com/install.sh | sh -s -- --system`.
Set `BOCHORD_INSTALL_DIR` to choose the directory.

For self-hosted instances, pass the URL to `bochord auth login` so the
CLI knows which server to authenticate against.
