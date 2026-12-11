import { arch, platform } from "node:os";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";
import { azureAuthCommand } from "./azureauth-command.js";
import { assertSafeArgument, execAzureAuth } from "./execAzureAuth.js";

export type AadTokenOptions = {
  /** ID of the resource to authenticate to. */
  resource: string;
  /** ID of the app registration to authenticate as. */
  client: string;
  /** ID of the tenant containing the client and resource entities. */
  tenant: string;

  /** Controls stdout output. Defaults to "status", which prints status but no token. */
  output?: "status" | "token" | "json" | "none";
  /** Authentication mode. Supported modes and defaults vary by platform; macOS defaults to "web". */
  mode?: "all" | "iwa" | "broker" | "web" | "devicecode";
  /** Preferred domain for filtering cached accounts; skips the account picker if only one matches. */
  domain?: string;
  /** Authentication timeout in minutes. Defaults to 15. */
  timeout?: string;
};

export type AadTokenResponse = {
  /** Authenticated user's account identifier. */
  user: string;
  /** Authenticated user's display name. */
  display_name: string;
  /** AAD access token for the requested resource. */
  token: string;
  /** Token expiration date as reported by azureauth. */
  expiration_date: string;
};

/**
 * Wrapper for `azureauth aad`. Please run `azureauth aad --help` for full command options and description.
 * @param options Options for token generation
 * @param azureAuthLocation Optional path to the `azureauth` executable
 * @returns AAD token details. Will be an object unless `output` is set to a non-`"json"` value.
 */
export const aadToken = async (
  options: AadTokenOptions,
  azureAuthLocation?: string,
): Promise<AadTokenResponse | string> => {
  if (!isSupportedPlatformAndArchitecture()) {
    throw new Error(
      `azureauth is not supported for platform ${platform()} and architecture ${arch()}`,
    );
  }

  for (const name of ["resource", "client", "tenant"] as const) {
    assertSafeArgument(name, options[name]);
  }
  for (const name of ["output", "mode", "domain", "timeout"] as const) {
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

  return execAzureAuth<AadTokenResponse>(
    command,
    env,
    "AAD token",
    options.output,
    authCommand.length > 1,
  );
};
