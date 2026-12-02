import { execFile } from "../utils/exec.js";
import { azureAuthCommand } from "./azureauth-command.js";

let memo: boolean | undefined = undefined;

export const clearMemo = () => {
  memo = void 0;
};

/**
 * Determine if a valid version (>=0.8.0.0) is installed
 * @returns Whether a valid version of azureauth is installed
 */
export const isAzureAuthInstalled = async (): Promise<boolean> => {
  if (memo === undefined) {
    try {
      const { command: authCommand, env } = azureAuthCommand();
      const [file, ...args] = authCommand;
      const result = await execFile(file, [...args, "--version"], { env });
      // version must be >=0.8.0.0
      const [, minor] = result.stdout.split(".");
      memo = parseInt(minor) >= 8;
    } catch {
      // azureauth not installed
      memo = false;
    }
  }

  return memo;
};
