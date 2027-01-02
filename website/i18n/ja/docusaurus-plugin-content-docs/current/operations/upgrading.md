# アップグレード

Postgres の migration は、`BOCHORD_MIGRATE=false` でない限り、起動時に自動で適用されます。Docker の image でも同じです。元に戻すには、前の image の tag をデプロイし、必要なら対応する down migration を先に手で適用します。バイナリが自動で戻すことはありません。

## 共同編集の入ったリリースへの rolling deploy {#rolling-deploy-to-the-release-with-live-editing}

migration 44 は、編集を log の中の操作に、バージョンを checkpoint に変えます。これを適用した後は、1 つ前のリリースの server はバージョンを保存できません。`versions.seq` に既定値が無いので insert が失敗し、バージョンは保存されません。もし保存できると、その server は古い snapshot を保存し、人が入力したテキストを消してしまいます。そのため、デプロイの順序が重要です。

1. `BOCHORD_MIGRATE=false` を設定しているなら、先に migration を適用します。
2. 新しい server の image をデプロイします。最初の新しい server が、起動時に migration を適用します。image には、同じリリースの CLI も入っています（[CLI は server と一緒に出す](../releasing.md#the-cli-ships-with-the-server)を参照）。
3. 途中で止めずに、古い server をすべて置き換えます。この期間は短くしてください。

古い server と新しい server が並んで動いている間は、次のようになります。

- 古い server に届いた作成、push、アップロードは、server のエラー（500）で失敗します。エージェントか人が送り直します。
- 古い server に届いた入力は 404 になります。ブラウザが自分でテキストを送り直すので、入力したテキストは失われません。
- 古い server が返すページや pull には、最新の入力が入っていないことがあります。
- 変更を古い server に問い合わせたページでは、読み手に「アクセス権がありません」のページが出ることがあります。再読み込みすると文書が表示されます。

1 つ前のリリースに戻すには、前の image をデプロイする前に、このリリースの down migration（45 から 34）を適用します。44 の down migration は、開いているバージョンがある間は拒否します。server は最後の編集から 10 分後にバージョンを封じるので、その間に誰も編集していないときに適用してください。
