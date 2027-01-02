# Quickstart

同梱の compose の構成は、この checkout から server を build し、Postgres、[versitygw](https://github.com/versity/versitygw)（S3）、ID プロバイダーの [Dex](https://dexidp.io/) と一緒に動かします。

```sh
git clone https://github.com/crestai-labs/bochord.git
cd bochord
docker compose up --build
```

<http://localhost:8080> を開き、`admin@example.com`、パスワード `password` でログインします。アプリは `localhost:8080` で配信し、文書は `127.0.0.1:8080` で表示します。ブラウザはこの 2 つを別の origin として扱います。

Dex は開発用のログインに限ったもので、固定のユーザーと固定の secret を使います。実際の運用では、自分の OIDC プロバイダー、Postgres、S3 を設定します。[セルフホスティング](self-hosting.md)を見てください。

次に、動いている server から CLI をインストールし、ログインします。

```sh
curl -fsSL http://localhost:8080/install.sh | sh
bochord auth login http://localhost:8080
```

最新リリースの CLI は Homebrew でもインストールできます: `brew install crestai-labs/tap/bochord`

Docker を使わずに build するには、`make build` を実行します。`bin/bochord-server` と `bin/bochord` ができます。

## CLI を使う {#use-the-cli}

```sh
# 文書を公開し、新しいバージョンを push する
bochord docs create report.html --title "Agent report" --personal
bochord docs pull doc_123 --out report.html
bochord docs push doc_123 report.html --summary "Update findings"

# ローカルの stylesheet、画像、script を使うページを 1 つのファイルにまとめる
bochord inline site/index.html -o report.html

# レビューを読み、答える
bochord docs comments list doc_123
bochord docs comments create doc_123 --quote "important text" --body "Please clarify this."
bochord docs comments resolve doc_123 cmt_123
bochord docs wait doc_123

# 一覧と検索
bochord folders list --path /Reports
bochord docs list "incident"
```

`--json` を付けると、構造化した出力になります。エージェントは、文書を書く前に `bochord guidelines` を実行してください。書き方の規則が表示されます。すべての command は [CLI のリファレンス](cli/overview.md)（英語）にあります。[`skills/bochord`](../skills/bochord/SKILL.md) は、エージェントに command の使い方を教える skill です。

操作できるグラフのように、文書自身の script が必要な文書は、運用者が server で許可するまで script なしで表示されます。

```sh
bochord-server docs allow-scripts doc_123
```

## 次に読むもの {#next-steps}

- [文書を公開し、更新する](guides/publish-documents.md)
- [コメントでレビューする](guides/review-with-comments.md)
- [セルフホスティング](self-hosting.md)
