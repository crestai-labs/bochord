# frontend が公開 URL を知る方法

server は `index.html` を返すとき、`BOCHORD_APP_ORIGIN` の値を placeholder に埋め込みます。React のアプリは、起動時にこの値を同期的に読めます。これにより、UI に表示する command は、コピーしてそのまま実行できます。

- **開発者**のページの、インストールとログインの command、`curl` の例。
- **サービスアカウント**の詳細パネルの、bearer token を使う CLI の例。

追加の API の呼び出しはありません。値は、server に設定済みの環境変数から取ります。
