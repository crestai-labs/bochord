# 利用者の CLI のインストール

リリースを公開したら、利用者（とそのエージェント）は次の command で CLI をインストールします。

```bash
curl -fsSL https://bochord.example.com/install.sh | sh
bochord auth login https://bochord.example.com
```

インストール済みの CLI があれば、インストーラーは同じ場所で置き換えます。無ければ、`~/.local/bin`、`~/bin`、`/usr/local/bin` のうち、すでに `PATH` にあって書き込める最初のディレクトリを使います。そのため、同じターミナルですぐに `bochord` を使えます。どれも `PATH` に無ければ、`~/.local/bin` にインストールし、新しいターミナルのために shell の profile にこのディレクトリを足します。システム全体にインストールするには、`curl -fsSL https://bochord.example.com/install.sh | sh -s -- --system` を実行します。ディレクトリを自分で選ぶには、`BOCHORD_INSTALL_DIR` を設定します。

セルフホストの server では、`bochord auth login` に URL を渡し、どの server で認証するかを CLI に伝えます。
