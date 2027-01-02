# Roadmap

Bochord（`crestai-labs/bochord`）は、Razorpay の SlashDocs（razorpay/slashdocs）v0.5.4 を基に、CrestAI の社内で HTML の文書を安全に共有するために手を入れる。

方針は次の 3 つである。

- 安全に本番へ載せることを先に済ませ、削除と認証の拡張は後に回す。
- JavaScript の無い文書を既定にし、動きが要る文書だけ文書ごとに許す。
- 文書は 1 つの HTML にまとめて載せる。複数 file と Git 正本の連携は作らない。

## 段 {#stages}

| 段  | やること                                                                                                                                                       | 終わりの条件                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 0   | 必須の手直し（文書ごとの origin、`__Host-` cookie、枠組みの禁止、利用者と token の失効）                                                                       | 済み（PR #1）                                     |
| 1   | 本番の土台: tailnet の中で HTTPS にする。app と表示用の origin は、tailnet の別々の hostname に出す                                                            | 表示が HTTPS になる                               |
| 2   | 攻撃面を減らす: MCP と OAuth、`bochord local`、CLI の自動 update、landing page、Helm、public mode、外部連携（Slack、Google Chat、GitHub、Google Groups）を削る | 済み（PR #11）                                    |
| 3   | script なしの表示を既定にする。`bochord inline`（local の CSS・画像・script の埋め込み、page 間の link の張り替え）を足す                                      | 済み（PR #10）。Strats Pages を畳むのは運用の判断 |
| 4   | 残りの穴: editor が他人のコメントを書き換えられる、CLI の token と service account の key に期限が無い、無効な利用者の service account を移す command が無い   | 監査の指摘が全部閉じる                            |
| 5   | 利用者を増やす: 自前の domain と wildcard の証明書で文書ごとの origin を有効にする。認証は ID + Password を数人に広げる → IdP 連携 → 外部公開                  | 段ごとに判断する                                  |
| 6   | 大きい削除: 文書ごとの KV の API、approvals、ブラウザでの共同編集の画面                                                                                        | 保守する code が約 4 割減る                       |

## 補足 {#notes}

- 利用者が 1 人の間は、tailnet の domain（`*.ts.net`）で足りる。tailnet は wildcard の hostname を出せないので、文書ごとの origin は使えず、表示用の origin は全文書で共有する。script なしの文書は他の文書を読めないので、共有の origin で困るのは script を許した文書だけである。
- 2 人目の利用者、または他のチームの文書を載せる前に、段 5 の文書ごとの origin を済ませる。
- 段 3 は、wrapper の script だけを CSP の nonce で許す。sandbox から `allow-scripts` を外す方式は、WebKit でコメント用の event listener が動かなくなるので採らない。
- 数式は `bochord inline` では焼かない。KaTeX を動かす仕組みを CLI に抱えない。書く側が、載せる前に KaTeX の `output: "mathml"` で MathML に焼く。MathML は script も font の読み込みも要らない。
- 段 6 の共同編集は、画面の側だけを削る。版の保存とコメント位置の引き継ぎは server の側の操作 log（`live.go`、`internal/textedit`、`comment_follow.go`）に依っているので残す。
- 削れる行数は見積もりで、実際に削って build した数字ではない。
