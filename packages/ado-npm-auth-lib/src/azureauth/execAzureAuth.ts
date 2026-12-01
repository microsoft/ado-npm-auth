import { spawnSync } from "node:child_process";
import { exec } from "../utils/exec.js";
import { isWsl } from "../utils/is-wsl.js";
import { isAzureAuthInstalled } from "./is-azureauth-installed.js";

/**
 * Runs AzureAuth, parses JSON when requested, and diagnoses missing installations.
 */
export async function execAzureAuth<T>(
  command: string[],
  env: NodeJS.ProcessEnv,
  tokenKind: "PAT" | "token",
  output?: string,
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
      throw new Error(`AzureAuth is not installed: ${error}`);
    }

    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Executes AzureAuth through the system binary on WSL or the shell elsewhere,
 * adding token-specific context to execution errors.
 */
async function execAzureAuthCommand(
  command: string[],
  env: NodeJS.ProcessEnv,
  tokenKind: "PAT" | "token",
): Promise<string> {
  const wsl = isWsl();

  try {
    if (wsl) {
      const result = spawnSync(command[0], command.slice(1), {
        encoding: "utf-8",
      });

      if (result.status !== 0 || (result.stderr && !result.stdout)) {
        throw new Error(
          `Azure Auth failed with exit code ${result.status}: ${result.stderr}`,
        );
      }

      return result.stdout;
    }

    const result = await exec(command.join(" "), { env });

    if (result.stderr && !result.stdout) {
      throw new Error(result.stderr);
    }

    return result.stdout;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Failed to get ADO ${tokenKind} from ${wsl ? "system" : "npx"} AzureAuth: ${message}`,
    );
  }
}
