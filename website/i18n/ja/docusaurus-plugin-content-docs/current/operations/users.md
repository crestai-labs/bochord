# ユーザーの無効化とセッションの失効

組織を離れた人を締め出すときや、漏れた認証情報のセッションを終わらせるときは、server のバイナリの `users` command を使います。`DATABASE_URL` に直接つなぐので、server の環境変数が設定されている場所で（例: `kubectl exec deploy/bochord -- bochord-server users list`）、同じリリースの server が migration を済ませたデータベースに対して実行してください。

```bash
bochord-server users list                     # メールアドレス、ID、状態
bochord-server users disable alice@acme.com
bochord-server users enable alice@acme.com
bochord-server users revoke-sessions alice@acme.com
```

`revoke-sessions` は、次のものをすぐに終わらせます。

- command より前に発行された、ブラウザのセッション
- そのユーザーの CLI の token すべて
- まだ完了していない CLI のログイン

ユーザーはもう一度ログインでき、新しい認証情報を受け取ります。

`disable` は同じことをしたうえで、ユーザーがログインすることも、認証情報を使うこともできないようにします。そのユーザーがオーナーのサービスアカウントのキーも使えなくなります。文書とコメントには、そのユーザーの名前が残ります。`enable` で、ユーザーは再びログインできます。失効した認証情報は失効したままですが、サービスアカウントのキーは再び使えます。

表示と印刷のリンクは数分で切れるもので、失効の対象になりません。サービスアカウントの移管を受け入れると、そのサービスアカウントのキーは失効します。前のオーナーが使い続けられないようにするためです。新しいオーナーは、新しいキーを作成します。
