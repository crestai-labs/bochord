# Releasing slashdocs

A release is a git tag. Pushing a tag that matches `v<major>.<minor>.<patch>`
(optionally with a pre-release suffix such as `v1.2.0-rc.1`) runs
[`.github/workflows/release.yml`](../.github/workflows/release.yml), which:

1. Builds the server image for `linux/amd64` and `linux/arm64` and pushes it to
   Docker Hub as `razorpay/slashdocs:<version>` and `razorpay/slashdocs:<major>.<minor>`.
   Stable releases also move `razorpay/slashdocs:latest`; pre-releases do not.
   The image contains the CLI binaries that the server serves.
2. Packages the Helm chart with `version` and `appVersion` set to the tag, so the
   chart defaults to the image that was just pushed.
3. Builds standalone CLI archives for Linux and macOS (amd64 and arm64) with
   GoReleaser, and publishes a GitHub Release containing the archives, a
   `checksums.txt`, the chart `.tgz`, and a changelog grouped from the commit
   messages since the previous tag.

The GitHub Release is created only after the image push succeeds, so release
notes never point at an image that does not exist.

## Who can release

Tag creation, update, and deletion on `v*` are restricted by a repository
ruleset to repository administrators. Everyone else contributes through pull
requests; merging to `master` requires a passing CI run and a review from a
code owner ([`.github/CODEOWNERS`](../.github/CODEOWNERS)).

## Cutting a release

```bash
git checkout master
git pull --ff-only
git tag -a v0.1.0 -m "slashdocs v0.1.0"
git push origin v0.1.0
```

Then watch the **Release** workflow under Actions. When it finishes:

- `docker pull razorpay/slashdocs:0.1.0` works on both architectures.
- The GitHub Release lists the CLI archives, `checksums.txt`, and `slashdocs-0.1.0.tgz`.

Edit the generated release notes afterwards if a highlight deserves a sentence
the commit messages do not give it.

## Versioning

- Tags are [semver](https://semver.org) with a `v` prefix. The version string
  baked into the server (`/commit.txt`, `slashdocs-server --version`) and the
  CLI (`slashdocs --version`) is the tag itself, for example `v0.1.0`.
- The image tag and chart version drop the `v`: `razorpay/slashdocs:0.1.0`,
  `slashdocs-0.1.0.tgz`.
- `charts/slashdocs/Chart.yaml` keeps a placeholder `version`/`appVersion` in
  git; the release workflow overrides both from the tag at package time.
- Breaking changes to the API, CLI flags, environment variables, or chart
  values bump the minor version while we are pre-1.0, and the major version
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
[Rolling deploy to the release with live editing](self-hosting.md#rolling-deploy-to-the-release-with-live-editing).

## Docker Hub credentials

`release.yml` logs in to Docker Hub with the organization-level Actions secrets
`PUBLIC_DOCKER_USERNAME` and `PUBLIC_DOCKER_PASSWORD`, the same pair the other
public Razorpay repositories use to publish under the `razorpay` Docker Hub
organization. They are already visible to this repository; nothing needs to be
added per repo. If they are ever rotated or renamed at the organization level,
update the two `secrets.*` references in `release.yml`.

`GITHUB_TOKEN` is provided automatically and is used to create the GitHub Release.

## Master images

Each commit that lands on `master` and passes the tests is published as
`razorpay/slashdocs:master` and `razorpay/slashdocs:sha-<commit>`, by the
**Docker image** job in [`ci.yml`](../.github/workflows/ci.yml). Use them to try
unreleased changes. Pull requests build the image but do not push it.

- `:master` moves with every commit. `:latest` moves only with a stable release
  tag.
- A master build's version is the next patch after the latest stable tag, as a
  pre-release that counts the commits since that tag, for example
  `v0.2.1-master.12`. It ranks above the release before it and
  below the next release.

## Re-running a release

Workflows are idempotent per tag: re-running the **Release** workflow re-pushes
the same image tags and replaces the GitHub Release contents (`mode: replace`).
If a tag was cut by mistake, delete the GitHub Release first, then the tag;
Docker Hub tags must be removed by hand in the Hub UI.
