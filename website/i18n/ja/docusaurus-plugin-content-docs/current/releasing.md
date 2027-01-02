# bochord のリリース

リリースは、annotated な git tag です。`v<major>.<minor>.<patch>`（`v1.2.0-rc.1` のような pre-release の接尾辞を付けてもよい）に一致する tag を push すると、[`.github/workflows/release.yml`](../.github/workflows/release.yml) が動きます。この workflow には、互いに独立した 2 つの job があります。

1. **GitHub Release** は、GoReleaser で Linux と macOS（amd64 と arm64）の単体の CLI の archive を build し、GitHub Release を公開します。Release には、archive、`checksums.txt`、リリースノートとして tag のメッセージの本文が入ります。
2. **Docker image** は、`linux/amd64` と `linux/arm64` の server の image を build し、`ghcr.io/crestai-labs/bochord:<version>` と `ghcr.io/crestai-labs/bochord:<major>.<minor>` として push します。安定版のリリースは `:latest` も動かします。pre-release は動かしません。image には、server が配る CLI のバイナリが入っています。

どちらも workflow の `GITHUB_TOKEN` だけを使い、設定する secret はありません。Homebrew の formula は、その後に手で更新します。

push した `v*` の tag は、決して作り直しません。Homebrew の formula は archive を checksum で検証するので、中身の変わったバージョンはインストールできなくなります。リリースに問題があれば、次の patch のバージョンで修正を出します。

## リリースの手順 {#cutting-a-release}

以下の command では、新しいバージョンを `X.Y.Z` とします。

### 1. `main` を確かめる {#1-check-main}

```bash
git checkout main
git pull --ff-only
git status --short
gh run list --workflow ci.yml --branch main --limit 1
```

作業ツリーに変更が無く、リリースする commit で CI が成功している必要があります。

### 2. ノートを書き、tag を push する {#2-write-the-notes-and-push-the-tag}

リリースノートを、リポジトリの外か、Git が追跡しない `notes.md` に、利用者に向けた言葉で書きます。`### Highlights` の節に続けて、`### Breaking`、`### Added`、`### Changed`、`### Removed`、`### Fixed` を置き、空の節は省きます。これが tag のメッセージの本文になります。`--cleanup=whitespace` は `###` の見出しを残します。付けないと、git がコメントとして取り除きます。

```bash
printf 'vX.Y.Z\n\n' | cat - notes.md | git tag -a --cleanup=whitespace -F - vX.Y.Z
git push origin vX.Y.Z
```

### 3. リリースを確かめる {#3-verify-the-release}

```bash
run=$(gh run list --workflow release.yml --event push --branch vX.Y.Z --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$run" --exit-status
dir=$(mktemp -d) && gh release download vX.Y.Z --dir "$dir"
(cd "$dir" && shasum -a 256 -c checksums.txt)
docker pull ghcr.io/crestai-labs/bochord:X.Y.Z
```

push の直後は、run がまだ一覧に無いことがあります。その場合 `run` は空になるので、取得し直します。リリースには、4 つの archive `bochord_X.Y.Z_{darwin,linux}_{amd64,arm64}.tar.gz` と `checksums.txt` があります。

GitHub は、コンテナの package を非公開で作成します。最初の push の後に、organization の owner が package の設定で `bochord` を一度だけ公開にします。それまで、`docker pull` にはログインが必要です。

### 4. Homebrew の formula を更新する {#4-update-the-homebrew-formula}

[crestai-labs/homebrew-tap](https://github.com/crestai-labs/homebrew-tap) の clone で実行します。

```bash
scripts/update.sh bochord X.Y.Z
git commit -am "bochord X.Y.Z"
git push
```

次に、新しいバージョンをインストールできることを確かめます。

```bash
brew update
brew install crestai-labs/tap/bochord   # または: brew upgrade bochord
"$(brew --prefix)/bin/bochord" --version
```

pre-release では、formula を更新しません。

## バージョンの付け方 {#versioning}

- tag は、`v` を前に付けた [semver](https://semver.org) です。CLI が表示するバージョン（`bochord --version`）は tag そのもので、たとえば `v0.1.0` です。server は、自分の commit を `/commit.txt` で返します。
- image の tag には `v` が付きません: `ghcr.io/crestai-labs/bochord:0.1.0`
- API、CLI の flag、環境変数の破壊的な変更では、1.0 より前は minor、その後は major のバージョンを上げます。リリースノートの **Breaking changes** に書きます。

## CLI は server と一緒に出す {#the-cli-ships-with-the-server}

CLI と server は、同じ tag からリリースします。image には同じリリースの CLI が入っており、単体の archive も同じ run で作られます。push の取り決めが変わった server を、その CLI なしでリリースしてはいけません。

共同編集の入ったリリース（migration 44）が、これに当たります。push は、`base_seq` を送るようになりました。`docs pull --out` がファイルについて記録した、HTML の seq です。1 つ前のリリースの CLI は seq を記録せず、`base_version_id` だけを送ります。そのため server には、ファイルが文書のどの状態のものかが分かりません。

- 文書が入力されている間、server は push を 409 `stale` で拒否し、CLI を更新して、pull し、もう一度 push するよう伝えます。
- 元のバージョンが封じられ、その後に入力があった場合、server は push をマージして `rebased: true` を返します。古い CLI はこれを無視します。マージしたバージョンをファイルに書き込まないまま、そのバージョンを元として記録します。そのため、同じファイルの次の push が、他の人のテキストを消します。
- 入力の途中で古い CLI が pull し、そのバージョンが push の前に封じられた場合も、push は pull の後に入力されたテキストを消します。

CLI は自分を更新しません。server からもう一度インストールします。リリースノートの **Breaking changes** に書いてください。[共同編集の入ったリリースへの rolling deploy](operations/upgrading.md#rolling-deploy-to-the-release-with-live-editing) も見てください。

## main の image {#main-images}

`main` に入り、test に通った commit は、[`ci.yml`](../.github/workflows/ci.yml) の **Docker image** の job が `ghcr.io/crestai-labs/bochord:main` と `ghcr.io/crestai-labs/bochord:sha-<commit>` として公開します。リリース前の変更を試すのに使います。pull request は image を build しますが、push しません。

- `:main` は commit のたびに動きます。`:latest` は、安定版のリリースの tag でだけ動きます。
- main の build のバージョンは、最新の安定版の tag の次の patch を、その tag からの commit の数を付けた pre-release にしたものです。たとえば `v0.2.1-main.12` です。前のリリースより新しく、次のリリースより古い扱いになります。

## リリースのやり直し {#re-running-a-release}

一時的な理由で job が失敗したら、その job だけをやり直します。**Docker image** は、同じ image の tag をもう一度 push します。**GitHub Release** は、アップロード済みの archive を置き換えられません。リリースはあるのに不完全なら、tag は残したままリリースを削除し、job をやり直します。formula がその archive を指した後は、決して行わないでください。
