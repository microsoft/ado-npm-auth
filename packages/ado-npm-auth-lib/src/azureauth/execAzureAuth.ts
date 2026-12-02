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

/**
 * Runs `azureauth`, parses JSON when requested, and diagnoses missing installations.
 */
export async function execAzureAuth<T>(
  command: string[],
  env: NodeJS.ProcessEnv,
  tokenKind: "ADO PAT" | "AAD token",
  output?: "json" | string,
): Promise<T | string> {
  try {
    const stdout = await execAzureAuthCommand(command, env, tokenKind);

    if (output === "json") {
      try {
        return JSON.parse(stdout) as T;
      } catch {
        throw new Error(`Failed to parse JSON output: ${stdout}`);
      }
    }

    return stdout;
  } catch (error) {
    if (!(await isAzureAuthInstalled())) {
      throw new Error(`azureauth is not installed: ${error}`);
    }

    throw new Error(error instanceof Error ? error.message : String(error));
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
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Failed to get ${tokenKind} using ${wsl ? "system" : "npx"} azureauth: ${message}`,
    );
  }
}
