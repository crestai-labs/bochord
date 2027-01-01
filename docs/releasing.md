# Releasing bochord

A release is an annotated git tag. Pushing a tag that matches
`v<major>.<minor>.<patch>` (optionally with a pre-release suffix such as
`v1.2.0-rc.1`) runs
[`.github/workflows/release.yml`](../.github/workflows/release.yml), whose two
jobs are independent of each other:

1. **GitHub Release** builds the standalone CLI archives for Linux and macOS
   (amd64 and arm64) with GoReleaser, and publishes a GitHub Release with the
   archives, a `checksums.txt`, and the body of the tag message as its notes.
2. **Docker image** builds the server image for `linux/amd64` and `linux/arm64`
   and pushes it as `ghcr.io/crestai-labs/bochord:<version>` and
   `ghcr.io/crestai-labs/bochord:<major>.<minor>`. Stable releases also move
   `:latest`; pre-releases do not. The image contains the CLI binaries that the
   server serves.

Both use only the `GITHUB_TOKEN` of the workflow; there is no secret to set.
The Homebrew formula is updated by hand afterwards.

Never recreate a pushed `v*` tag. The Homebrew formula verifies the archives by
checksum, so a version whose contents change no longer installs. If a release
has a problem, ship the fix as the next patch version.

## Cutting a release

In the commands below, the new version is `X.Y.Z`.

### 1. Check `main`

```bash
git checkout main
git pull --ff-only
git status --short
gh run list --workflow ci.yml --branch main --limit 1
```

The tree must be clean, and CI must have passed on the commit to release.

### 2. Write the notes and push the tag

Write the release notes in `notes.md`, outside the repository or untracked, in
words for users: a `### Highlights` section, then `### Breaking`, `### Added`,
`### Changed`, `### Removed` and `### Fixed`, without the empty ones. They become
the body of the tag message. `--cleanup=whitespace` keeps the `###` headings,
which git otherwise strips as comments.

```bash
printf 'vX.Y.Z\n\n' | cat - notes.md | git tag -a --cleanup=whitespace -F - vX.Y.Z
git push origin vX.Y.Z
```

### 3. Verify the release

```bash
run=$(gh run list --workflow release.yml --event push --branch vX.Y.Z --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$run" --exit-status
dir=$(mktemp -d) && gh release download vX.Y.Z --dir "$dir"
(cd "$dir" && shasum -a 256 -c checksums.txt)
docker pull ghcr.io/crestai-labs/bochord:X.Y.Z
```

Right after the push the run may not be in the list yet; `run` is then empty, so
fetch it again. The release has four archives,
`bochord_X.Y.Z_{darwin,linux}_{amd64,arm64}.tar.gz`, and `checksums.txt`.

GitHub creates a container package as private. After the first push, an
organization owner makes `bochord` public once, in the settings of the package;
until then, `docker pull` needs a login.

### 4. Update the Homebrew formula

In a clone of
[crestai-labs/homebrew-tap](https://github.com/crestai-labs/homebrew-tap):

```bash
scripts/update.sh bochord X.Y.Z
git commit -am "bochord X.Y.Z"
git push
```

Then check that the new version installs:

```bash
brew update
brew install crestai-labs/tap/bochord   # or: brew upgrade bochord
"$(brew --prefix)/bin/bochord" --version
```

Do not update the formula for a pre-release.

## Versioning

- Tags are [semver](https://semver.org) with a `v` prefix. The version that
  the CLI prints (`bochord --version`) is the tag itself, for example `v0.1.0`.
  The server reports its commit at `/commit.txt`.
- The image tag drops the `v`: `ghcr.io/crestai-labs/bochord:0.1.0`.
- Breaking changes to the API, CLI flags, or environment variables
  bump the minor version while we are pre-1.0, and the major version
  after that. Call them out under **Breaking changes** in the release notes.

## The CLI ships with the server

Release the CLI and the server from the same tag. The image already carries
the CLI of its release, and the standalone archives come from the same run.
Never release a server whose push contract changed without its CLI.

The release with live editing (migration 44) is such a release. A push now
sends `base_seq`, the seq of the HTML that `docs pull --out` recorded for the
file. A CLI of the release before records no seq and sends only
`base_version_id`, and the server then cannot tell which state of the
document the file holds:

- While people type in the document, the server refuses the push with
  409 `stale` and the message to update the CLI, pull, and push again.
- When the base version is sealed and people typed after it, the server
  merges the push and answers `rebased: true`. The old CLI ignores this. It
  does not write the merged version into the file, and it records that
  version as the base. Its next push of the same file thus removes the text
  of the other people.
- When the old CLI pulled while people typed, and their version is sealed
  before the push, the push also removes the text that they typed after the
  pull.

A CLI does not update itself: install it again from the server. Call
this out under **Breaking changes** in the release notes. See also
[Rolling deploy to the release with live editing](operations/upgrading.md#rolling-deploy-to-the-release-with-live-editing).

## Main images

Each commit that lands on `main` and passes the tests is published as
`ghcr.io/crestai-labs/bochord:main` and `ghcr.io/crestai-labs/bochord:sha-<commit>`,
by the **Docker image** job in [`ci.yml`](../.github/workflows/ci.yml). Use them
to try unreleased changes. Pull requests build the image but do not push it.

- `:main` moves with every commit. `:latest` moves only with a stable release
  tag.
- A main build's version is the next patch after the latest stable tag, as a
  pre-release that counts the commits since that tag, for example
  `v0.2.1-main.12`. It ranks above the release before it and
  below the next release.

## Re-running a release

If a job fails for a passing reason, re-run that job alone. **Docker image**
pushes the same image tags again. **GitHub Release** cannot replace an archive
that it already uploaded: if the release exists but is incomplete, delete it,
keep the tag, and then re-run the job. Never do so once the formula points at
its archives.
