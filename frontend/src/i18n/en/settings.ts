import type { Namespace } from "../types";

// The settings pages of bots and of developers.
export const settings = {
  bots: "Bots",
  botsDescription:
    "Bots (service accounts in the API) are their own identities — share docs with them just like you would with a person. Use them for n8n workflows, scheduled jobs, or anything that runs without you.",
  newBot: "New bot",
  botsLoadFailed: "Could not load bots",
  botsEmpty: "No bots yet. Create one to share docs with it.",
  suspendedByAdmin: "suspended by an administrator",
  disabled: "disabled",
  keyFailed: "Could not make a key for {name}",
  keyRevoked: "Revoked key “{key}” of {name}.",
  revokeFailed: "Could not revoke key",
  botEnabled: "Enabled {name}.",
  botDisabled: "Disabled {name}.",
  updateFailed: "Could not update bot",
  enable: "Enable",
  disable: "Disable",
  enableAsk: "Enable “{name}”?",
  disableAsk: "Disable “{name}”?",
  enableText: "Agents using active keys will be able to authenticate again.",
  disableText:
    "All agents using this bot will immediately lose access. Keys and grants are retained.",
  cancel: "Cancel",
  apiKeys: "API keys",
  keyName: "Key name",
  newKey: "New key",
  keyNameCameBack: "Your key name from earlier came back.",
  keysLoadFailed: "Could not load keys",
  revokeKey: "Revoke key {name}",
  revokeKeyAsk: "Revoke key “{name}”?",
  revokeKeyText: "Agents using this key will immediately lose access.",
  revoke: "Revoke",
  keysEmpty: "No keys yet. Mint one to start using the CLI.",
  quickstart: "Headless agent quickstart",
  quickstartText:
    "The CLI reads the server and the key from the environment, so it needs no login:",
  rawHttp: "For raw HTTP:",
  createFailed: "Could not create {name}",
  newBotDescription:
    "Bots are their own identities — share docs with them just like you would with a person.",
  name: "Name",
  nameHint:
    "Letters, numbers, and hyphens. Add {domain} to pick your bot's address, or skip it and we'll pick one for you.",
  addressSuffix: "Addresses must end in {suffix}.",
  botNameCameBack: "Your bot name from earlier came back.",
  createBot: "Create bot",

  developers: "Developers",
  developersDescription:
    "Use bochord from a terminal, or build directly against the API.",
  setUpCli: "Set up the CLI",
  setUpCliText:
    "Prefer working from a terminal or letting a local agent run bochord commands? Install the CLI and bundled agent skill.",
  install: "Install",
  installPlatforms: "Works on macOS and Linux.",
  signInOnce: "Sign in once",
  authModel: "Authentication model",
  authModelText: "Interactive sign-in for people, bearer tokens for unattended agents.",
  interactiveSignIn: "Interactive sign-in",
  interactiveSignInText:
    "OpenID Connect through this server's configured identity provider. The CLI uses it when you run {command}.",
  botToken: "Bot token",
  botTokenText:
    "Bearer token for headless agents that can't run OAuth — n8n, scheduled jobs, CI. Mint a key under {bots} and pass it as {header}.",
  botsCardText:
    "Bots (service accounts in the API) are headless identities for agents that can’t run OAuth (n8n, CI, scheduled jobs). Mint bearer tokens here. Most users should ignore this — the CLI handles interactive sign-in automatically.",
  manageBots: "Manage bots",
  apiReference: "API reference",
  apiReferenceText: "OpenAPI spec and Swagger UI.",
  rawHttpExample: "Example: raw HTTP",
  rawHttpExampleText: "List documents with the bearer token of a bot.",
} as const satisfies Namespace;
