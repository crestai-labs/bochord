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
};
