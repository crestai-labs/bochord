# 文書を公開し、更新する

このガイドには、自分の server にログインした CLI が必要です。[Quickstart](../quickstart.md) を見てください。すべての flag は [Commands](../cli/commands.md#bochord-docs)（英語）にあります。

## HTML ファイルを 1 つ書く {#write-one-html-file}

文書は 1 つの HTML ファイルです。画像の埋め込み方や、読み手のライト / ダークのテーマへの合わせ方など、書き方の規則は CLI に付属しています。

```sh
bochord guidelines
```

ローカルの stylesheet、画像、script を使うページは、先に 1 つのファイルにまとめます。

```sh
bochord inline site/index.html -o report.html
```

## 文書を作成する {#create-the-document}

```sh
bochord docs create report.html --title "Agent report" --folder-id fld_123
```

この command は文書の URL を出力します。フォルダの ID は `bochord folders list` で分かります。マイプロジェクトに入れるには、`--folder-id` の代わりに `--personal` を使います。

## 共有する {#share-it}

```sh
bochord docs grants add doc_123 --to alice@example.com --role commenter
bochord docs grants add doc_123 --everyone --role viewer
```

## 新しいバージョンを push する {#push-a-new-version}

先に文書を pull し、そのファイルを編集して push します。

```sh
bochord docs pull doc_123 --out report.html
# report.html を編集する
bochord docs push doc_123 report.html --summary "Update findings"
```

pull は、ファイルが文書のどの状態のものかを記録します。この記録の無いファイルの push は拒否されます。pull の後に他の人が別のテキストを変えていたときは、server があなたの push とその編集をマージし、CLI が結果をファイルに書き込みます。同じテキストを変えていたときは、push が拒否されます。もう一度 pull し、変更をやり直してください。

## 一部の語句だけを変える {#change-a-few-words}

`docs edit` は、一致するテキストだけを置き換え、文書の残りには手を付けません。そのため、他の場所のコメントは動きません。

```sh
bochord docs edit doc_123 --old "TTL of 10 minutes" --new "TTL of 5 minutes"
```

元のテキストは、文書の中にちょうど 1 回だけ現れる必要があります。前後の語句を足して絞り込むか、`--all` を付けてすべて置き換えてください。
