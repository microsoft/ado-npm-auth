import { arch, platform } from "node:os";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";
import { azureAuthCommand } from "./azureauth-command.js";
import { execAzureAuth } from "./execAzureAuth.js";

export type AdoTokenOptions = {
  resource: string;
  client: string;
  tenant: string;

  output?: string;
  mode?: "all" | "iwa" | "broker" | "web" | "devicecode"; // [default: broker, then web]
  domain?: string;
  timeout?: string;
};

export type AdoTokenResponse = {
  user: string;
  display_name: string;
  token: string;
  expiration_date: string;
};

/**
 * Wrapper for `azureauth ado token`. Please run `azureauth ado token --help` for full command options and description
 * @param options Options for token generation
 * @returns ADO token details
 */
export const adoToken = async (
  options: AdoTokenOptions,
  azureAuthLocation?: string,
): Promise<AdoTokenResponse | string> => {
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
    `aad`,
    "--resource",
    options.resource,
    "--client",
    options.client,
    "--tenant",
    options.tenant,
  ];

  if (options.domain) {
    command.push("--domain", options.domain);
  }

  if (options.output) {
    command.push("--output", options.output);
  }

  if (options.mode) {
    command.push("--mode", options.mode);
  }

  if (options.timeout) {
    command.push("--timeout", options.timeout);
  }

  return execAzureAuth<AdoTokenResponse>(command, env, "token", options.output);
};
