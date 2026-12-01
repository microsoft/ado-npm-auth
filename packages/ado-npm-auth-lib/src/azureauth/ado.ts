import { arch, platform } from "node:os";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";
import { azureAuthCommand } from "./azureauth-command.js";
import { isWsl } from "../utils/is-wsl.js";
import { execAzureAuth } from "./execAzureAuth.js";

export type AdoPatOptions = {
  promptHint: string;
  organization: string;
  displayName: string;
  scope: string[];
  output?: string;
  mode?: string;
  domain?: string;
  timeout?: string;
};

export type AdoPatResponse = {
  displayName: string;
  validTo: string;
  scope: string[];
  targetAccounts: string[];
  validFrom: string;
  authorizationId: string;
  token: string;
};

/**
 * Wrapper for `azureauth ado pat`. Please run `azureauth ado pat --help` for full command options and description
 * @param options Options for PAT generation
 * @returns ADO PAT details
 */
export const adoPat = async (
  options: AdoPatOptions,
  azureAuthLocation?: string,
): Promise<AdoPatResponse | string> => {
  if (!isSupportedPlatformAndArchitecture()) {
    throw new Error(
      `AzureAuth is not supported for platform ${platform()} and architecture ${arch()}`,
    );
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
    // Only the shell-based exec path requires quoting the prompt hint.
    isWsl() ? options.promptHint : `"${options.promptHint}"`,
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

  if (options.timeout) {
    command.push("--timeout", options.timeout);
  }

  return execAzureAuth<AdoPatResponse>(command, env, "PAT", options.output);
};
