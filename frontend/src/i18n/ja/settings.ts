import type { settings as en } from "../en/settings";
import type { Translation } from "../types";

export const settings: Translation<typeof en> = {
  bots: "ボット",
  botsDescription:
    "ボット（API ではサービスアカウント）は独立した ID です。人と同じように文書を共有できます。n8n のワークフローや定期実行のジョブなど、あなたがいなくても動く処理に使います。",
  newBot: "新しいボット",
  botsLoadFailed: "ボットを読み込めませんでした",
  botsEmpty: "ボットはまだありません。作成すると、文書を共有できます。",
  suspendedByAdmin: "管理者が停止",
  disabled: "無効",
  keyFailed: "{name} のキーを作成できませんでした",
  keyRevoked: "{name} のキー「{key}」を無効にしました。",
  revokeFailed: "キーを無効にできませんでした",
  botEnabled: "{name} を有効にしました。",
  botDisabled: "{name} を無効にしました。",
  updateFailed: "ボットを更新できませんでした",
  enable: "有効にする",
  disable: "無効にする",
  enableAsk: "「{name}」を有効にしますか？",
  disableAsk: "「{name}」を無効にしますか？",
  enableText: "有効なキーを使うエージェントが、再び認証できるようになります。",
  disableText:
    "このボットを使うすべてのエージェントが、すぐにアクセスできなくなります。キーと共有の設定は残ります。",
  cancel: "キャンセル",
  apiKeys: "API キー",
  keyName: "キーの名前",
  newKey: "新しいキー",
  keyNameCameBack: "以前に入力したキーの名前を復元しました。",
  keysLoadFailed: "キーを読み込めませんでした",
  revokeKey: "キー {name} を無効にする",
  revokeKeyAsk: "キー「{name}」を無効にしますか？",
  revokeKeyText: "このキーを使うエージェントは、すぐにアクセスできなくなります。",
  revoke: "無効にする",
  keysEmpty: "キーはまだありません。作成すると CLI で使えます。",
  quickstart: "ヘッドレスのエージェントで使う",
  quickstartText: "CLI はサーバーとキーを環境変数から読むので、ログインは要りません:",
  rawHttp: "HTTP で直接使う場合:",
  createFailed: "{name} を作成できませんでした",
  newBotDescription: "ボットは独立した ID です。人と同じように文書を共有できます。",
  name: "名前",
  nameHint:
    "英数字とハイフンが使えます。{domain} を付けるとボットのアドレスを指定でき、省くと自動で決まります。",
  addressSuffix: "アドレスは {suffix} で終わる必要があります。",
  botNameCameBack: "以前に入力したボットの名前を復元しました。",
  createBot: "ボットを作成",

  developers: "開発者",
  developersDescription: "ターミナルから bochord を使うか、API で直接開発します。",
  setUpCli: "CLI の準備",
  setUpCliText:
    "ターミナルで作業したり、ローカルのエージェントに bochord のコマンドを実行させたりする場合は、CLI と同梱のエージェント用スキルをインストールします。",
  install: "インストール",
  installPlatforms: "macOS と Linux で動きます。",
  signInOnce: "最初に一度ログイン",
  authModel: "認証の仕組み",
  authModelText:
    "人は対話型のログイン、無人のエージェントは Bearer トークンを使います。",
  interactiveSignIn: "対話型のログイン",
  interactiveSignInText:
    "このサーバーに設定された ID プロバイダーによる OpenID Connect です。CLI では {command} を実行したときに使われます。",
  botToken: "ボットのトークン",
  botTokenText:
    "OAuth を使えないヘッドレスのエージェント（n8n、定期実行のジョブ、CI）向けの Bearer トークンです。{bots} でキーを作成し、{header} として渡します。",
  botsCardText:
    "ボット（API ではサービスアカウント）は、OAuth を使えないエージェント（n8n、CI、定期実行のジョブ）のための ID です。ここで Bearer トークンを作成します。対話型のログインは CLI が自動で行うので、多くの人には不要です。",
  manageBots: "ボットを管理",
  apiReference: "API リファレンス",
  apiReferenceText: "OpenAPI の仕様と Swagger UI です。",
  rawHttpExample: "例: HTTP で直接使う",
  rawHttpExampleText: "ボットの Bearer トークンで文書の一覧を取得します。",
};
