# skill でエージェントに教える

[`skills/bochord`](../../skills/bochord/SKILL.md) は、CLI をいつ、どう使うかをエージェントに教える skill です。先に書き方の規則を読むこと、レポートを公開すること、写しを作らずに文書を更新すること、レビューに答えることを教えます。

## インストールする {#install-it}

リポジトリの checkout から、エージェントの skill のディレクトリにコピーします。Claude Code の場合は次のとおりです。

```sh
mkdir -p ~/.claude/skills
cp -R skills/bochord ~/.claude/skills/
```

エージェントの `PATH` に `bochord` CLI があり、自分の server に[ログイン](../cli/overview.md#auth)（英語）している必要があります。

## 使う {#use-it}

文書を書くように頼むか、文書の URL を渡します。

> 障害の内容をレポートにまとめて、bochord で公開して。

> `https://bochord.example.com/app/d/doc_123` のコメントに対応して。

skill に対応していないエージェントも、CLI だけで作業できます。文書を書く前に `bochord guidelines` を実行するよう伝えてください。
