import { APIError } from "@/api";
import { currentLanguage, t, type MessageKey } from "@/i18n";
import { errors } from "@/i18n/en/errors";

// A message of the server for people starts with a capital and ends with a
// stop. Others, as "invalid body", are for developers.
const forPeople = (message: string) => /^[A-Z].*[.!?]$/.test(message);

// The codes whose message is always the same. Others, as bad_request, carry
// messages that differ: their message shows when it is for people.
const GENERIC = new Set(["bad_request", "conflict", "forbidden", "not_found"]);

// errorKey is the message of the catalog for an error of the server, in a
// language other than English.
function errorKey(e: APIError): MessageKey | undefined {
  if (!(e.code in errors) || e.code === "generic") return undefined;
  if (GENERIC.has(e.code) && forPeople(e.message)) return undefined;
  return `errors.${e.code}` as MessageKey;
}

// errorMessage extracts a human-readable message from an unknown thrown value,
// falling back to the supplied default when none is available. English shows
// the message of the server. Another language shows its own words for the
// code of the error, and the message of the server when it has none.
export function errorMessage(e: unknown, fallback?: string): string {
  if (e instanceof APIError && currentLanguage() !== "en") {
    const key = errorKey(e);
    if (key) return (t as (key: MessageKey) => string)(key);
  }
  if (e instanceof Error && e.message) return e.message;
  return fallback ?? t("errors.generic");
}
