import { arch, platform } from "node:os";
import { spawnSync } from "node:child_process";
import { exec } from "../utils/exec.js";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";
import { azureAuthCommand } from "./azureauth-command.js";
import { isWsl } from "../utils/is-wsl.js";
import { isAzureAuthInstalled } from "./is-azureauth-installed.js";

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
    `--resource ${options.resource}`,
    `--client ${options.client}`,
    `--tenant ${options.tenant}`,
  ];

  if (options.domain) {
    command.push(`--domain ${options.domain}`);
  }

  if (options.output) {
    command.push(`--output ${options.output}`);
  }

  if (options.mode) {
    command.push(`--mode ${options.mode}`);
  }

  if (options.timeout) {
    command.push(`--timeout ${options.timeout}`);
  }

  try {
    let result;
    if (isWsl()) {
      try {
        result = spawnSync(command[0], command.slice(1), { encoding: "utf-8" });

        if (result.status !== 0 || (result.stderr && !result.stdout)) {
          throw new Error(
            `Azure Auth failed with exit code ${result.status}: ${result.stderr}`,
          );
        }
      } catch (error: any) {
        throw new Error(
          `Failed to get Ado Token from system AzureAuth: ${error.message}`,
        );
      }
    } else {
      try {
        result = await exec(command.join(" "), { env });

        if (result.stderr && !result.stdout) {
          throw new Error(result.stderr);
        }
      } catch (error: any) {
        throw new Error(
          `Failed to get Ado Token from npx AzureAuth: ${error.message}`,
        );
      }
    }

    if (options.output === "json") {
      try {
        return JSON.parse(result.stdout) as AdoTokenResponse;
      } catch {
        throw new Error(`Failed to parse JSON output: ${result.stdout}`);
      }
    }

    return result.stdout;
  } catch (error: any) {
    if (!(await isAzureAuthInstalled())) {
      throw new Error(`AzureAuth is not installed: ${error}`);
    }

    throw new Error(error.message);
  }
};
