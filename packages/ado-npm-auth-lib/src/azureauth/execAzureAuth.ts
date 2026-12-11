import { spawnSync } from "node:child_process";
import { execFile } from "../utils/exec.js";
import { isWsl } from "../utils/is-wsl.js";
import { isAzureAuthInstalled } from "./is-azureauth-installed.js";

const SAFE_ARGUMENT = /^[\w.:@/-]+$/;

/**
 * Throws if an `azureauth` argument contains characters outside the allowed set.
 * azureauth is launched without a shell, but inputs are validated anyway as
 * defense in depth (e.g. `npm exec` forwards arguments to the azureauth bin).
 */
export const assertSafeArgument = (
  name: string,
  value: string,
  pattern: RegExp = SAFE_ARGUMENT,
) => {
  if (!pattern.test(value)) {
    throw new Error(
      `Invalid value for --${name}: ${JSON.stringify(value)} contains unsupported characters`,
    );
  }
};

export class AzureAuthDeniedError extends Error {}

/**
 * Runs `azureauth`, parses JSON when requested, and diagnoses missing installations.
 */
export async function execAzureAuth<T>(
  command: string[],
  env: NodeJS.ProcessEnv,
  tokenKind: "ADO PAT" | "AAD token",
  output?: "json" | string,
  probeNpmInstallation = false,
): Promise<T | string> {
  try {
    const stdout = await execAzureAuthCommand(command, env, tokenKind);

    if (output === "json") {
      try {
        return JSON.parse(stdout) as T;
      } catch {
        throw new Error("Failed to parse azureauth JSON output");
      }
    }

    return stdout;
  } catch (error) {
    // A native binary (including an explicitly selected one) must never
    // trigger the npm-based installation probe, even on a failed sign-in.
    if (probeNpmInstallation && !(await isAzureAuthInstalled())) {
      throw new Error("azureauth is not installed");
    }

    throw error;
  }
}

/**
 * Executes `azureauth` without a shell (system binary on WSL, npm exec elsewhere),
 * adding token-specific context to execution errors.
 */
async function execAzureAuthCommand(
  command: string[],
  env: NodeJS.ProcessEnv,
  tokenKind: "ADO PAT" | "AAD token",
): Promise<string> {
  const wsl = isWsl();
  const [file, ...args] = command;

  try {
    if (wsl) {
      const result = spawnSync(file, args, {
        encoding: "utf-8",
      });

      if (result.status !== 0 || (result.stderr && !result.stdout)) {
        throw new Error(
          `azureauth failed with exit code ${result.status}: ${result.stderr}`,
        );
      }

      return result.stdout;
    }

    const result = await execFile(file, args, { env });

    if (result.stderr && !result.stdout) {
      throw new Error(result.stderr);
    }

    return result.stdout;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      /cancel|access.denied|consent.required|AADSTS(?:53003|65001)/i.test(
        message,
      )
    ) {
      throw new AzureAuthDeniedError(
        `AzureAuth sign-in for ${tokenKind} was canceled or denied`,
      );
    }
    throw new Error(
      `Failed to get ${tokenKind}; check the azureauth executable, account and tenant`,
    );
  }
}
