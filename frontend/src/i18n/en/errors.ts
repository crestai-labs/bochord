import type { Namespace } from "../types";

// The errors of the server by their code, and the generic ones by status.
// English shows the message of the server itself: these are for the other
// languages, and say the same thing.
export const errors = {
  generic: "Something went wrong.",
  // Generic, by code, when the server gives no message for people.
  bad_request: "The request was not valid.",
  unauthorized: "Sign in to continue.",
  forbidden: "You do not have permission to do that.",
  not_found: "It was not found. It may have moved or been deleted.",
  conflict: "It changed in the meantime. Reload, then try again.",
  internal: "The server had a problem. Try again later.",
  http_error: "The request failed. Try again.",
  // Codes with one message.
  rate_limited: "Too many requests. Try again in a minute.",
  payload_too_large: "The file or the change is too large.",
  folder_not_empty: "This project has documents. Move or delete them first.",
  approver_no_access: "That person can't open this document. Share it with them first.",
  admin_disabled: "An administrator stopped this bot. Ask them to start it again.",
  owner_active: "Only the project of a stopped person moves to another owner.",
  comment_changed: "The comment changed. Load it, then try again.",
  feature_disabled: "This feature is turned off.",
  blob_storage_failed: "Could not store the file. Try again later.",
} as const satisfies Namespace;
