import { execa } from "execa";
import { azureAuthCommand } from "./azure-auth-command.js";

export type AdoPatOptions = {
  /** Context for authentication prompts and telemetry, when captured. */
  promptHint: string;
  /** Name of the Azure DevOps organization. */
  organization: string;
  /** Name of the PAT. */
  displayName: string;
  /** Token scopes for accessing Azure DevOps resources, passed as repeated --scope flags. */
  scope: string[];
  /** Controls how PAT information is displayed. This wrapper defaults to "json". */
  output?:
    | "none"
    | "status"
    | "token"
    | "base64"
    | "header"
    | "headervalue"
    | "json";
  /** Authentication mode. Supported modes and defaults vary by platform; macOS defaults to "web". */
  mode?: string;
  /** Preferred domain for cached accounts; skips the picker if only one matches. Defaults to "microsoft.com". */
  domain?: string;
  /** Authentication timeout in minutes. Defaults to 15. */
  timeout?: string;
};

export type AdoPatResponse = {
  /** Name of the PAT. */
  displayName: string;
  /** PAT expiration date as reported by azureauth. */
  validTo: string;
  /** Scopes granted to the PAT. */
  scope: string[];
  /** Target account identifiers associated with the PAT. */
  targetAccounts: string[];
  /** Date from which the PAT is valid, as reported by azureauth. */
  validFrom: string;
  /** Identifier of the PAT authorization. */
  authorizationId: string;
  /** Personal access token for Azure DevOps. */
  token: string;
};

export const args = (options: AdoPatOptions) => {
  const args = [
    "ado",
    "pat",
    "--prompt-hint",
    options.promptHint,
    "--organization",
    options.organization,
    "--display-name",
    options.displayName,
    ...options.scope.flatMap((scope) => ["--scope", scope]),
  ];

  if (options.output) {
    args.push("--output", options.output);
  } else {
    args.push("--output", "json");
  }

  if (options.mode) {
    args.push("--mode", options.mode);
  }

  if (options.domain) {
    args.push("--domain", options.domain);
  }

  if (options.timeout) {
    args.push("--timeout", options.timeout);
  }

  return args;
};

/**
 * Wrapper for `azureauth ado pat`. Please run `azureauth ado pat --help` for full command options and description
 * @param options Options for PAT generation
 * @returns ADO PAT details. Will be an object unless `output` is set to a non-`"json"` value.
 */
export const run = async (
  options: AdoPatOptions,
): Promise<AdoPatResponse | string> => {
  const commandArgs = args(options);

  try {
    const result = await execa(azureAuthCommand(), commandArgs);

    if (options.output === "json") {
      return JSON.parse(result.stdout) as AdoPatResponse;
    }

    return result.stdout;
  } catch (error: any) {
    throw new Error("Failed to get Ado Pat: " + error.message);
  }
};
