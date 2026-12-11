import { arch, platform } from "node:os";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";
import { azureAuthCommand } from "./azureauth-command.js";
import { isValidAdoOrganization } from "../utils/get-organization-from-feed-url.js";
import { assertSafeArgument, execAzureAuth } from "./execAzureAuth.js";

const SAFE_PROMPT_HINT = /^[\w .,:@/-]+$/;

export type AdoPatOptions = {
  /** Context for authentication prompts and telemetry, when captured. */
  promptHint: string;
  /** Name of the Azure DevOps organization. */
  organization: string;
  /** Name of the PAT. */
  displayName: string;
  /** Token scopes for accessing Azure DevOps resources, passed as repeated `--scope` flags. */
  scope: string[];
  /** Controls how PAT information is displayed. Defaults to "token". */
  output?:
    | "none"
    | "status"
    | "token"
    | "base64"
    | "header"
    | "headervalue"
    | "json";
  /** Authentication mode. Supported modes and defaults vary by platform. */
  mode?: string;
  /** Preferred domain for cached accounts; skips the picker if only one matches. Defaults to "microsoft.com". */
  domain?: string;
  tenant?: string;
  /** Authentication timeout in minutes. Defaults to 15. */
  timeout?: string;
};

export type AdoPatResponse = {
  /** Name of the PAT. */
  displayName: string;
  /** PAT expiration date as reported by `azureauth`. */
  validTo: string;
  /** Scopes granted to the PAT. */
  scope: string[];
  /** Target account identifiers associated with the PAT. */
  targetAccounts: string[];
  /** Date from which the PAT is valid, as reported by `azureauth`. */
  validFrom: string;
  /** Identifier of the PAT authorization. */
  authorizationId: string;
  /** Personal access token for Azure DevOps. */
  token: string;
};

/**
 * Wrapper for `azureauth ado pat`. Please run `azureauth ado pat --help` for full command options and description.
 * @param options Options for PAT generation
 * @param azureAuthLocation Optional path to the `azureauth` executable
 * @returns ADO PAT details
 */
export const adoPat = async (
  options: AdoPatOptions,
  azureAuthLocation?: string,
): Promise<AdoPatResponse | string> => {
  if (!isSupportedPlatformAndArchitecture()) {
    throw new Error(
      `azureauth is not supported for platform ${platform()} and architecture ${arch()}`,
    );
  }

  if (!isValidAdoOrganization(options.organization)) {
    throw new Error(
      `Invalid Azure DevOps organization: ${JSON.stringify(options.organization)}`,
    );
  }
  assertSafeArgument("prompt-hint", options.promptHint, SAFE_PROMPT_HINT);
  assertSafeArgument("display-name", options.displayName);
  options.scope.forEach((scope) => assertSafeArgument("scope", scope));
  for (const name of [
    "output",
    "mode",
    "domain",
    "tenant",
    "timeout",
  ] as const) {
    const value = options[name];
    if (value) {
      assertSafeArgument(name, value);
    }
  }

  const { command: authCommand, env } = azureAuthLocation
    ? {
        command: [azureAuthLocation],
        env: process.env,
      }
    : azureAuthCommand();

  const command = [
    ...authCommand,
    `ado`,
    `pat`,
    "--prompt-hint",
    options.promptHint,
    "--organization",
    options.organization,
    "--display-name",
    options.displayName,
    ...options.scope.flatMap((scope) => ["--scope", scope]),
  ];

  if (options.output) {
    command.push("--output", options.output);
  }

  if (options.mode) {
    command.push("--mode", options.mode);
  }

  if (options.domain) {
    command.push("--domain", options.domain);
  }

  if (options.tenant) {
    command.push("--tenant", options.tenant);
  }

  if (options.timeout) {
    command.push("--timeout", options.timeout);
  }

  return execAzureAuth<AdoPatResponse>(
    command,
    env,
    "ADO PAT",
    options.output,
    authCommand.length > 1,
  );
};
