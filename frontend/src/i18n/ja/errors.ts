import type { errors as en } from "../en/errors";
import type { Translation } from "../types";

export const errors: Translation<typeof en> = {
  generic: "問題が発生しました。",
  bad_request: "リクエストが正しくありません。",
  unauthorized: "続けるにはログインしてください。",
  forbidden: "この操作を行う権限がありません。",
  not_found: "見つかりませんでした。移動または削除された可能性があります。",
  conflict: "その間に変更がありました。再読み込みして、もう一度お試しください。",
  internal: "サーバーで問題が発生しました。しばらくしてからお試しください。",
  http_error: "リクエストに失敗しました。もう一度お試しください。",
  rate_limited: "リクエストが多すぎます。1 分ほど待ってからお試しください。",
  payload_too_large: "ファイルまたは変更が大きすぎます。",
  folder_not_empty:
    "このプロジェクトには文書があります。先に移動するか削除してください。",
  approver_no_access: "この人はこの文書を開けません。先に共有してください。",
  admin_disabled:
    "管理者がこのボットを停止しました。再開するには管理者に依頼してください。",
  owner_active: "別のオーナーに移せるのは、停止された人のプロジェクトだけです。",
  comment_changed: "コメントが変更されました。読み込み直してからお試しください。",
  feature_disabled: "この機能は無効になっています。",
  blob_storage_failed:
    "ファイルを保存できませんでした。しばらくしてからお試しください。",
  personal_project: "マイプロジェクトではこの操作はできません。",
  personal_project_no_members:
    "マイプロジェクトにはメンバーを追加できません。代わりに中の文書を共有してください。",
  personal_project_keeps_name: "マイプロジェクトの名前は変更できません。",
  personal_project_no_delete: "マイプロジェクトは削除できません。",
  personal_project_keeps_owner: "マイプロジェクトのオーナーは変更できません。",
  bot_no_personal:
    "ボットにはマイプロジェクトがありません。ボットはメンバーになっているプロジェクトに書き込みます。",
  address_taken: "{address} は既に使われています。別のアドレスをお試しください。",
  bot_name_missing: "ボットの名前を入力してください。",
  bot_name_invalid: "ボットの名前には英字、数字、ハイフンを使ってください。",
  bot_address_suffix: "アドレスは .bot で終わる必要があります。",
  not_an_address: "メールアドレスまたはボットのアドレスではないようです。",
  no_such_user:
    "このメールアドレスの bochord ユーザーはいません。一度ログインしてもらってから、もう一度お試しください。",
  groups_unavailable: "Google グループへの共有は使えません。",
  admin_not_everyone: "管理者にできるのは個人かボットだけです。全員は指定できません。",
  folder_no_grants:
    "プロジェクト内のフォルダには個別に共有できません。代わりにプロジェクトを共有してください。",
  folder_name_taken: "同じ名前のフォルダが既にあります。",
  folder_to_top:
    "フォルダを一番上に移動することはできません。代わりにプロジェクトを作成してください。",
  folder_leaves_personal:
    "フォルダはマイプロジェクトと共有プロジェクトの間で移動できません。代わりに中の文書を移動してください。",
  project_into_folder: "プロジェクトをフォルダの中に移動することはできません。",
  document_in_project:
    "文書はプロジェクトの外に出せません。別のフォルダに移動してください。",
  not_a_project: "オーナーを移せるのはプロジェクトだけです。",
  already_owner: "既にこのプロジェクトのオーナーです。",
  owner_not_person:
    "プロジェクトのオーナーには人を指定してください。ボットは指定できません。",
  project_name_taken: "この人は同じ名前のプロジェクトを既に持っています。",
  person_stopped: "この人は停止されています。",
  cannot_stop_self: "自分自身を停止することはできません。",
};
