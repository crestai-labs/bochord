# ログインの設定

bochord は、人を OpenID Connect で認証します。プロバイダーを 1 つ選びます。

- **Google**: 従来の `GOOGLE_OAUTH_CLIENT_ID` と `GOOGLE_OAUTH_CLIENT_SECRET` の組を設定します（手順は下にあります）。
- **その他の OIDC プロバイダー**: `BOCHORD_OIDC_ISSUER_URL`、`BOCHORD_OIDC_CLIENT_ID`、`BOCHORD_OIDC_CLIENT_SECRET` を設定します（[汎用の OIDC プロバイダー](#generic-oidc-providers)を参照）。

設定するのは、どちらか一方だけです。両方を設定すると、server は起動しません。

bochord は LDAP に直接つなぎません。LDAP や Active Directory のアカウントでログインするには、Dex（[LDAP connector](https://dexidp.io/docs/connectors/ldap/)）や Keycloak（user federation）など、LDAP につながる OIDC プロバイダーを使い、汎用の OIDC プロバイダーとして設定します。

## Google の手順（Google Cloud Console） {#google-step-by-step-google-cloud-console}

1. **プロジェクトを選ぶか、作成します。** [console.cloud.google.com](https://console.cloud.google.com/) を開き、上部のプロジェクトの選択から、プロジェクトを作成するか（例: `bochord`）、既存のものを選びます。以下の作業は、すべてこのプロジェクトの中で行います。
2. **OAuth の同意画面を設定します**（APIs & Services → OAuth consent screen）。ユーザーの種類を選びます。
   - **Internal**: 自分の Google Workspace の組織のアカウントだけがログインできます。`org` の環境（下を参照）ではこれを選びます。Google によるアプリの審査も要りません。
   - **External**: どの Google アカウントでもログインできます。`public` の環境で使います。アプリが「Testing」の間は、登録したテストユーザーだけがログインできます。全員に開くには **Publish app** を押します。

   アプリの名前、サポート用のメールアドレス、開発者の連絡先を入力します。機密性の高い scope や制限付きの scope は**要りません**。bochord が読むのは基本のプロフィールとメールアドレスだけで、既定の機密でない scope に含まれています。

3. **OAuth client を作成します**（APIs & Services → Credentials → Create credentials → OAuth client ID）。Application type は **Web application** です。名前を付けます（例: `bochord web`）。
4. **承認済みの redirect URI を追加します。** この環境の origin に `/v1/auth/google/callback` を付けたものと、正確に一致する必要があります。

   ```text
   https://bochord.example.com/v1/auth/google/callback
   ```

   ローカルで試すには、次も追加します。

   ```text
   http://localhost:8080/v1/auth/google/callback
   ```

   1 つの client に、複数の redirect URI を登録できます（例: 本番とローカル）。host は `BOCHORD_APP_ORIGIN` と正確に一致させます。scheme と host を合わせ、末尾に slash を付けません。（「Authorized JavaScript origins」は要りません。bochord は server 側の redirect flow を使います。）

5. **認証情報をコピーします。** client を作成したら、**Client ID** と **Client secret** を `GOOGLE_OAUTH_CLIENT_ID` と `GOOGLE_OAUTH_CLIENT_SECRET`（または自分の secret store）にコピーします。

> 組織の domain が 1 つのとき、bochord は Google の `hd=<domain>` パラメーターをログインの URL に自動で足します。アカウントの選択画面が、自分の Workspace の domain に絞られます。実際の制限は、ログイン後のメールアドレスの domain の検査が担います。

## 汎用の OIDC プロバイダー {#generic-oidc-providers}

authorization code flow と discovery（`/.well-known/openid-configuration`）に対応した OpenID Connect プロバイダーなら使えます。Okta、Entra ID、Keycloak、Dex は動作を確認しています。IdP で、次の redirect URI を持つ confidential な **web** アプリケーションを作成します。

```text
https://bochord.example.com/v1/auth/oidc/callback
```

次に、設定します。

```text
BOCHORD_OIDC_ISSUER_URL=https://sso.example.com
BOCHORD_OIDC_CLIENT_ID=bochord
BOCHORD_OIDC_CLIENT_SECRET=...
# ログインのボタンに出す名前（任意。"Continue with <name>"。既定は "SSO"）
BOCHORD_OIDC_PROVIDER_NAME=Okta
```

server は起動時に issuer からプロバイダーの endpoint を見つけ、`openid email profile` の scope を要求し、ID token を issuer の JWKS で検証します。ID token には、空でない `sub` と `email` の claim が必要です。`name` と `picture` は、任意のプロフィール項目に使います。ID token は、メールアドレスが確認済みであることも示す必要があります。つまり、`email_verified` が true でなければなりません。Entra ID は `email_verified` を送りません。Entra のアプリの登録で **Token configuration** を開き、ID token の optional claim に `email` と `xms_edov` を追加して保存してください。ポータルの一覧に `xms_edov` が無ければ、**Manifest** の `optionalClaims.idToken` に `{"name": "xms_edov", "essential": false}` を追加します。

server が、ブラウザとは違う URL で IdP につなぐ場合があります。docker compose ではよくあることで、ブラウザからは `http://localhost:5556` に見えますが、コンテナは `http://dex:5556` につなぐ必要があります。この場合は、`BOCHORD_OIDC_INTERNAL_ISSUER_URL` に server 側の URL を設定します。discovery、token の交換、JWKS の取得には内部の URL を使い、ID token は引き続き公開の `BOCHORD_OIDC_ISSUER_URL` に対して検証します。

`users.google_sub` にある各ユーザーの識別キーは、issuer の URL そのものと、token の `sub` から作ります。`BOCHORD_OIDC_ISSUER_URL` を変えるときは（host、port、scheme、末尾の slash の変更や、バックアップを別の環境に復元した場合）、以前の issuer の URL を `BOCHORD_OIDC_PREVIOUS_ISSUER_URLS` に追加します。確認済みのメールアドレスと token の `sub` が同じなら、各ユーザーの次のログインで、既存のアカウントが新しいキーに移ります。server は、新旧のキーとともに `relinked user to a new oidc identity` を log に出します。

それ以外で、確認済みのメールアドレスが別のキーのアカウントのものであるログインは、`409 conflict` で失敗し、log に両方のキーが出ます。同じ issuer で `sub` が新しくなった場合も含みます。たとえば、IdP がユーザーを削除して作り直した場合や、メールボックスを新しい人に渡した場合です。Google と汎用の OIDC プロバイダーの間の移行も含みます。意図してアカウントを移すには、そのキーを消します。同じ確認済みのメールアドレスでの次のログインが、そのアカウントを引き継ぎます。

```sql
UPDATE users SET google_sub = NULL WHERE email = 'person@example.com';
```

例: ローカルで試すための最小の [Dex](https://dexidp.io/) の構成は次のとおりです。

```yaml
# dex-config.yaml
issuer: http://localhost:5556
storage: { type: memory }
web: { http: 0.0.0.0:5556 }
staticClients:
  - id: bochord
    secret: dex-client-secret
    name: bochord
    redirectURIs:
      - http://localhost:8080/v1/auth/oidc/callback
enablePasswordDB: true
staticPasswords:
  - email: admin@example.com
    # "password" の bcrypt
    hash: "$2a$10$2b2cU8CPhOTaGrs1HRQuAueS7JTT5ZHsHSzYiFPm1leZck7Mc8T4W"
    username: admin
    userID: 08a8684b-db88-4b73-90a9-3cd1661f5466
```

これに対応する bochord の設定は次のとおりです。

```text
BOCHORD_OIDC_ISSUER_URL=http://localhost:5556
BOCHORD_OIDC_INTERNAL_ISSUER_URL=http://dex:5556   # bochord が同じ compose の network で動く場合だけ
BOCHORD_OIDC_CLIENT_ID=bochord
BOCHORD_OIDC_CLIENT_SECRET=dex-client-secret
BOCHORD_OIDC_PROVIDER_NAME=Dex
```

## 組織とログインの制限 {#the-org-and-its-login-gate}

ログインできるのは、組織の domain の人だけです（`BOCHORD_ORG_DOMAINS`。カンマ区切りで、買収などで増えた複数の domain を書けます）。この設定が無いと、server は起動しません。認証できるのは組織のメンバーだけで、読み手は全員ログインするので、「全員」への共有は _組織の全員_ への共有を意味します。UI に出す組織の名前は `BOCHORD_ORG_NAME` で設定します（例: "Anyone in Acme"）。人の検索では、ログインしたことのあるすべてのユーザーが見つかります。

> Google を使う場合は、OAuth の同意画面を **Internal** にして、Google 自体がログインを Workspace の組織に限るようにします。さらに、`BOCHORD_ORG_DOMAINS` に同じメールの domain を設定します。この 2 つで、組織のメンバーだけが認証できるようになります。

```text
BOCHORD_ORG_DOMAINS=acme.com,acme-labs.io
BOCHORD_ORG_NAME=Acme
```

作成されるすべての文書に適用する、server 全体の共有の既定値も設定できます（`BOCHORD_DEFAULT_DOC_PERMISSION`: `viewer`、`commenter`、`editor`、または既定の `private`）。利用者は、CLI を使うときに自分の環境で同じ環境変数を設定し、別の既定値を選べます。
