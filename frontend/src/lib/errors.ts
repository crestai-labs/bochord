import { APIError } from "@/api";
import { currentLanguage, t, type MessageKey } from "@/i18n";
import { errors } from "@/i18n/en/errors";

// A message of the server for people starts with a capital and ends with a
// stop. Others, as "invalid body", are for developers.
const forPeople = (message: string) => /^[A-Z].*[.!?]$/.test(message);

// The codes whose message is always the same. Others, as bad_request, carry
// messages that differ: their message shows when it is for people.
const GENERIC = new Set(["bad_request", "conflict", "forbidden", "not_found"]);

// The details of an error: the reason that personal_project gives, and the
// values that the message names, as the address of address_taken.
function detailsOf(e: APIError): Record<string, string> {
  const details = e.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) return {};
  return Object.fromEntries(
    Object.entries(details).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
}

// errorKey is the message of the catalog for an error of the server, in a
// language other than English. A reason in the details picks a message of
// its own, as personal_project_no_delete.
function errorKey(e: APIError, details: Record<string, string>): string | undefined {
  if (!(e.code in errors) || e.code === "generic") return undefined;
  if (GENERIC.has(e.code) && forPeople(e.message)) return undefined;
  const reason = details.reason && `${e.code}_${details.reason}`;
  return reason && reason in errors ? reason : e.code;
}

// errorMessage extracts a human-readable message from an unknown thrown value,
// falling back to the supplied default when none is available. English shows
// the message of the server. Another language shows its own words for the
// code of the error, and the message of the server when it has none.
export function errorMessage(e: unknown, fallback?: string): string {
  if (e instanceof APIError && currentLanguage() !== "en") {
    const details = detailsOf(e);
    const key = errorKey(e, details);
    // A message that names a value that the server did not give is not
    // shown: the message of the server says it.
    const text =
      key &&
      (t as (key: MessageKey, vars: object) => string)(
        `errors.${key}` as MessageKey,
        details,
      );
    if (text && !/\{\w+\}/.test(text)) return text;
  }
  if (e instanceof Error && e.message) return e.message;
  return fallback ?? t("errors.generic");
}
