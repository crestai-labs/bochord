# bochord のセルフホスティング

`bochord` は、Web UI を組み込んだ 1 つの Go バイナリです。Postgres、S3 互換の blob ストレージ、OpenID Connect の ID プロバイダー（Google、Okta、Entra ID、Keycloak、Dex など）は、自分で用意します。

## 準備 {#set-up}

- [必要なもの](operations/requirements.md): server に必要なものと、アプリと表示用の origin を分けること
- [ログインの設定](operations/sign-in.md): Google、組織とログインの制限、<a id="generic-oidc-providers"></a>[汎用の OIDC プロバイダー](operations/sign-in.md#generic-oidc-providers)
- [環境変数](operations/environment-variables.md): バイナリが読むすべての変数

## デプロイ {#deploy}

- [ローカルの開発環境（docker compose）](operations/docker-compose.md)
- [Docker](operations/docker.md)
- [ベアメタル / systemd](operations/systemd.md)
- [本番環境のチェックリスト](operations/production-checklist.md)
- [利用者の CLI のインストール](operations/cli-installation.md)

## 運用 {#operate}

- [管理者](operations/administrators.md)
- [ユーザーの無効化とセッションの失効](operations/users.md)
- [アップグレード](operations/upgrading.md)
- [承認のイベント](operations/approval-events.md): 署名付きの Webhook
- [ヘルスチェックとメタデータの endpoint](operations/endpoints.md)

## 仕組み {#how-it-works}

- [frontend が公開 URL を知る方法](operations/frontend-url.md)
- [文書のタイトルとリンクのプレビュー](operations/link-previews.md)
- [ストレージについて](operations/storage.md)
