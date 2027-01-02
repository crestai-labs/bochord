# コメントでレビューする

## ブラウザから {#in-the-browser}

直しの要る語句を選択し、コメントを書きます。返信、リアクション、スレッドを解決するボタンは、スレッドの中にあります。

## CLI から {#from-the-cli}

レビューのために文書を公開したら、すぐにフィードバックを待ちます。

```sh
bochord docs wait doc_123
```

この command は、レビューする人が書くのを止めて 2 分たつと、新しいメッセージのあるスレッドを返します。承認と却下は、すぐに返します。各スレッドに答え、変更を push して、また待ちます。

```sh
bochord docs comments list doc_123
bochord docs comments reply doc_123 cmt_123 --body "Fixed in the new version."
bochord docs push doc_123 report.html --summary "Address review comments"
bochord docs comments resolve doc_123 cmt_123
```

自分から文書にコメントするには、テキストをそのまま引用します。

```sh
bochord docs comments create doc_123 --quote "important text" --body "Please clarify this."
```

## 承認を依頼する {#ask-for-an-approval}

文書のオーナーが承認者を割り当てます。承認者には、先にアクセス権が必要です。

```sh
bochord docs approvers add doc_123 --to reviewer@example.com
bochord docs approvals list doc_123
```

承認者は、ブラウザか CLI で判断します。

```sh
bochord docs approve doc_123
bochord docs reject doc_123 --note "Needs a rollback plan."
```

判断が何に対するものかは、[コメントと承認](../concepts/comments.md)で説明しています。
