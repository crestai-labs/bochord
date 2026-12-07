import { t } from "@/i18n";

// Shared domain constants for comment statuses and roles.
export const COMMENT_STATUS = {
  open: "open",
  resolved: "resolved",
} as const;
export type CommentStatus = (typeof COMMENT_STATUS)[keyof typeof COMMENT_STATUS];

export const COMMENT_FILTERS = ["all", "open", "resolved"] as const;
export type CommentFilter = (typeof COMMENT_FILTERS)[number];
export const COMMENT_FILTER_ALL: CommentFilter = "all";

export function matchesCommentFilter(status: string, filter: CommentFilter): boolean {
  if (filter === COMMENT_FILTER_ALL) return true;
  return filter === COMMENT_STATUS.resolved
    ? status === COMMENT_STATUS.resolved
    : status !== COMMENT_STATUS.resolved;
}

// The label of each role is in English: roleLabel gives it in the language
// of the reader.
export const ROLES = [
  { value: "viewer", label: "Viewer" },
  { value: "commenter", label: "Commenter" },
  { value: "editor", label: "Editor" },
] as const;
// A grant on a project may also make an admin: one who manages its members
// and settings.
export const PROJECT_ROLES = [...ROLES, { value: "admin", label: "Admin" }] as const;

const ROLE_LABELS = {
  viewer: "common.roleViewer",
  commenter: "common.roleCommenter",
  editor: "common.roleEditor",
  admin: "common.roleAdmin",
  owner: "common.roleOwner",
} as const;

// roleLabel gives the name of a role in the language of now, or the role
// itself when it has none. A component that calls it uses useT, so that it
// renders again on a change of the language.
export function roleLabel(role: string) {
  return role in ROLE_LABELS ? t(ROLE_LABELS[role as keyof typeof ROLE_LABELS]) : role;
}
export const DEFAULT_ROLE = "commenter";
// The order of the server (repo.RoleOrder).
export const ROLE_RANK: Record<string, number> = {
  viewer: 1,
  commenter: 2,
  editor: 3,
  admin: 4,
  owner: 5,
};

export function canManageSharing(role?: string) {
  return (ROLE_RANK[role || ""] || 0) >= ROLE_RANK.editor;
}

// canManageProject tells whether a role on a project manages its members and
// settings: an admin, or the owner.
export function canManageProject(role?: string) {
  return (ROLE_RANK[role || ""] || 0) >= ROLE_RANK.admin;
}

// GENERAL_ACCESS_NONE is the sentinel role for "no general access" (the
// "anyone" grant is absent). The visible label comes from the server's
// everyone_label.
export const GENERAL_ACCESS_NONE = "none";

// Bot addresses end in `.bot`. The server enforces this; the client uses it
// only for inline hints.
export const BOT_DOMAIN_SUFFIX = ".bot";

// An email or a bot address. The server makes the full check.
export const ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The name that the server gives My project of each person. The app shows
// it in the language of the reader.
const PERSONAL_TITLE = "My project";

// folderTitle gives the title of a folder or a project to show. A component
// that calls it uses useT, so that it renders again on a change of the
// language.
export function folderTitle(folder: { title: string; personal?: boolean }) {
  return folder.personal && folder.title === PERSONAL_TITLE
    ? t("common.myProject")
    : folder.title;
}
