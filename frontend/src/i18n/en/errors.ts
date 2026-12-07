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
  // Codes that name one refusal each. personal_project tells which rule of
  // My project by details.reason.
  personal_project: "My project does not allow that.",
  personal_project_no_members:
    "My project takes no members. Share a document in it instead.",
  personal_project_keeps_name: "My project keeps its name.",
  personal_project_no_delete: "My project can't be deleted.",
  personal_project_keeps_owner: "My project stays with its owner.",
  bot_no_personal:
    "A bot has no My project. It writes to the projects that it is a member of.",
  address_taken: "Someone already uses {address}. Try a different address.",
  bot_name_missing: "Tell us a name for your bot.",
  bot_name_invalid: "Use letters, numbers, and hyphens for the bot's name.",
  bot_address_suffix: "Addresses must end in .bot.",
  not_an_address: "That doesn't look like an email or bot address.",
  no_such_user:
    "No bochord user exists for that email. Ask them to sign in once, then try again.",
  groups_unavailable: "Google Group sharing is not available.",
  admin_not_everyone: "Admin is for a person or a bot, not for everyone.",
  folder_no_grants:
    "A folder in a project takes no grants of its own. Share the project instead.",
  folder_name_taken: "A folder with that name already exists here.",
  folder_to_top: "A folder can't be moved to the top. Create a project instead.",
  folder_leaves_personal:
    "A folder does not move between My project and a shared project. Move its documents instead.",
  project_into_folder: "A project can't be moved into a folder.",
  document_in_project:
    "A document stays in a project. Move it to another folder instead.",
  not_a_project: "Only a project has an owner to transfer.",
  already_owner: "You own this project already.",
  owner_not_person: "A project goes to a person, not to a bot.",
  project_name_taken: "They own a project of the same name already.",
  person_stopped: "That person is stopped.",
  cannot_stop_self: "You cannot stop yourself.",
} as const satisfies Namespace;
