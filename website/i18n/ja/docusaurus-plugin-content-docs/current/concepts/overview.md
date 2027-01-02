# Bochord の仕組み

```mermaid
flowchart LR
    browser["ブラウザ<br/>(React UI)"]
    clients["bochord CLI / エージェント"]

    subgraph server["bochord-server（1 つの Go バイナリ）"]
        api["REST API"]
        fe["組み込みの frontend"]
        dl["組み込みの CLI のダウンロード<br/>+ install.sh"]
        render["sandbox での文書の表示"]
    end

    pg[("Postgres<br/>メタデータ、コメント、<br/>アクセス権、セッション")]
    s3[("S3 互換の blob ストア<br/>変更されない HTML のバージョン")]

    browser -- "アプリの origin" --> api
    browser -- "アプリの origin" --> fe
    browser -- "表示用の origin" --> render
    clients -- "REST" --> api
    clients -- "CLI のインストール" --> dl
    api --> pg
    api --> s3
    render --> s3
```

server は、frontend と CLI のダウンロードを組み込んだ 1 つの Go バイナリです。メタデータは Postgres に、HTML の全バージョンは S3 互換のストレージに保存します。アプリと文書は別々の hostname で配信するので、ブラウザの same-origin policy により、文書は読み手のセッションに触れられません。

| 概念               | 意味                                                                                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文書               | 1 つで完結する HTML ファイル。内容を変える push は毎回新しいバージョンになる。履歴は全バージョンを残し、プレビューと復元ができる                                                                                      |
| 表示               | 文書は、表示用の origin の sandbox 付き iframe で表示する。文書の script は既定では動かない。運用者は、1 つの文書なら `bochord-server docs allow-scripts <doc_id>` で、全文書なら `BOCHORD_RENDER_SCRIPTS` で許可する |
| フォルダ           | 文書と他のフォルダを入れる。UI ではツリーで表示する。アクセス権は、プロジェクト（最上位のフォルダ）か文書に対して、人、サービスアカウント、または全員に、閲覧者、コメント可、編集者のいずれかで与える                 |
| コメント           | 引用したテキスト、またはグラフや図の中の位置に付くスレッド。返信、リアクション、解決と再開ができる。エージェントは CLI から読み、答える                                                                               |
| 承認               | オーナーが、人やサービスアカウントに文書の承認を依頼する。承認のイベントは、署名付きの [Webhook](../operations/approval-events.md) に送れる                                                                           |
| サービスアカウント | エージェントと CI のための、キーを持つ ID。人は OpenID Connect（Google、Okta、Entra ID、Keycloak、Dex など）でログインする                                                                                            |

## Bochord ではないもの {#what-bochord-is-not}

- **エディタや wiki ではありません。** 文書は、エージェントか人が別の場所で書き、完成した HTML として公開します。
- **静的サイトのホスティングではありません。** 1 つの文書は 1 つの HTML ファイルです。複数のファイルから成るサイトや、Git を正本とする文書は扱いません。ローカルの素材を使うページは、`bochord inline` で 1 つのファイルにまとめます。
- **一般公開のためのサービスではありません。** 読み手は全員ログインします。1 つの組織の中で使うために作られています。
