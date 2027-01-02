# 必要なもの

- Postgres 14 以降
- S3 互換の object storage（AWS S3、MinIO、Cloudflare R2 など）
- OIDC の ID プロバイダー（Google の OAuth web client、または Okta、Entra ID、Keycloak、Dex などの OpenID Connect プロバイダー）
- 本番環境では、公開用の HTTPS の origin

**アプリと表示用の origin を分けます**。

```text
BOCHORD_APP_ORIGIN=https://bochord.example.com
BOCHORD_RENDER_ORIGIN=https://*.render.bochord.example.com
```

`*` により、文書ごとに専用の hostname が付きます。文書 `doc_abc` は `https://d-abc.render.bochord.example.com` で表示され、他の hostname では表示されません。こうすると、ブラウザの same-origin policy が文書どうしを隔てます。文書は、読み手が開ける他の文書を読めず、`localStorage` も共有しません。これには、`*.render.bochord.example.com` の wildcard の DNS レコードと、wildcard の TLS 証明書が必要です。`*` は先頭の label の全体でなければならず、アプリの hostname は wildcard の範囲の外に置く必要があります。

`*` の無い表示用の origin は、全文書で 1 つの origin になります。server は警告を出して起動します。この場合、どの文書も、読み手がアクセスできる他のすべての文書を読めます。書き手の全員が互いを信頼できる場合にだけ使ってください。

表示用の origin は、アップロードされた HTML を sandbox 付きの iframe の中で配信します。別の hostname に置くことで、信頼できない利用者の HTML を、ログイン済みのアプリの origin から隔てます。cookie は host ごとに決まるので、scheme や port が違うだけでは足りません。2 つの hostname が同じだと、server は起動しません。ローカルや使い捨ての環境では `BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN=true` でこの検査を外せますが、アップロードされた文書がアプリの origin に対して script を動かせることを受け入れることになります。

既定では、文書はどの host からも素材を読み込め、どの host にも接続できます。文書が中身を外に送れないようにするには、`BOCHORD_RENDER_ALLOWED_HOSTS` に hostname をカンマ区切りで設定します（例: `fonts.googleapis.com,fonts.gstatic.com,cdn.jsdelivr.net`）。その場合も、文書は inline の script と style、`data:` と `blob:` の URL を使えます。一方、script、style、font、画像、メディア、frame、worker、`fetch` と WebSocket の接続は、これらの host と表示用の origin に限られ、form はどこにも送信できません。リンクは通常どおり開きます。

既定では、文書は自身の script なしで表示されます（`BOCHORD_RENDER_SCRIPTS`、既定は `per-document`）。表示用のフレームで動くのは、bochord 自身の script だけです。文書自身の script、イベントハンドラーの属性、`javascript:` のリンクは何もせず、文書は接続、form の送信、frame の読み込みができません。inline の style は働き、style、font、画像、メディアは、`data:` の URL と `BOCHORD_RENDER_ALLOWED_HOSTS` の host から読み込めます。コメントはこれまでどおり使えます。読み手が script を必要とする文書（hover の付いたグラフ、タブの切り替え）では、運用者が許可すると script が動きます。

```bash
bochord-server docs scripts                # script が動いてよい文書
bochord-server docs allow-scripts doc_abc
bochord-server docs deny-scripts doc_abc
```

`docs` の command は、[ユーザーの無効化とセッションの失効](users.md)の `users` の command と同じく、`DATABASE_URL` に直接つなぎます。許可した文書は、`BOCHORD_RENDER_ALLOWED_HOSTS` を説明した段落の規則で表示されます。`BOCHORD_RENDER_SCRIPTS=allow` は、すべての文書の script を動かします。文書の KV の API（`window.bochord`）と、script が描いたテキストの編集には、文書の script が必要です。

表示用の hostname で frontend のページを直接開くと、アプリの hostname に redirect します。token の付いた `/v/...` と `/print/...` の文書の route は、表示用の hostname で動き続けます。

アプリ自身のページは、frame に入れられることを拒否し（`X-Frame-Options: DENY`、`frame-ancestors 'none'`）、`Cross-Origin-Opener-Policy: same-origin` を設定します。そのため、文書は frame や window を通してアプリに触れられません。HTTPS では、セッションの cookie は `__Host-bochord_session` です。別の subdomain のページが、この cookie を仕込むことはできません。
