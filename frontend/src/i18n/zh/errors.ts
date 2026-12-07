import type { errors as en } from "../en/errors";
import type { Translation } from "../types";

export const errors: Translation<typeof en> = {
  generic: "出了点问题。",
  bad_request: "请求无效。",
  unauthorized: "请登录后继续。",
  forbidden: "你无权执行此操作。",
  not_found: "未找到，可能已被移动或删除。",
  conflict: "内容已被更改。请重新加载后再试。",
  internal: "服务器出现问题，请稍后再试。",
  http_error: "请求失败，请重试。",
  rate_limited: "请求过多，请一分钟后再试。",
  payload_too_large: "文件或更改过大。",
  folder_not_empty: "此项目中有文档。请先移动或删除它们。",
  approver_no_access: "此人无法打开此文档。请先与其共享。",
  admin_disabled: "管理员已停用此机器人。请联系管理员重新启用。",
  owner_active: "只有已停用用户的项目才能转给其他所有者。",
  comment_changed: "评论已更改。请重新加载后再试。",
  feature_disabled: "此功能已关闭。",
  blob_storage_failed: "无法存储文件，请稍后再试。",
};
