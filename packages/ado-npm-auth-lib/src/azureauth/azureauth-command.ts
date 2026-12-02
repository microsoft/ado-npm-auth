import { existsSync } from "node:fs";
import { platform } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { isWsl } from "../utils/is-wsl.js";

let memo: string[] | undefined = undefined;

export const clearMemo = () => {
  memo = void 0;
};

const npmExecArgs: string[] = ["exec", "--silent", "--yes", "azureauth", "--"];
const npxEnv = {
  ...process.env,
  // Use the version from the public registry to avoid a cycle
  npm_config_registry: "https://registry.npmjs.org",
};

/**
 * On Windows, npm is a `.cmd` shim, which Node can only launch through a shell.
 * To avoid a shell, run npm's JavaScript entry point with the current node binary.
 */
const windowsNpmCommand = (): string[] => {
  const npmCliFrom = (dir: string) =>
    join(dir, "node_modules", "npm", "bin", "npm-cli.js");
  const pathDirs = (process.env.PATH || process.env.Path || "")
    .split(delimiter)
    .filter((dir) => dir && existsSync(join(dir, "npm.cmd")));
  const candidates = [
    npmCliFrom(dirname(process.execPath)),
    ...pathDirs.map(npmCliFrom),
  ];

  const npmCli = candidates.find((candidate) => existsSync(candidate));
  if (!npmCli) {
    throw new Error(
      "Unable to locate npm-cli.js to launch azureauth. Install azureauth and pass its path with --azureAuthLocation.",
    );
  }

  return [process.execPath, npmCli];
};

/**
 * Get the executable path of azureauth command
 * @returns the executable followed by any arguments needed to run azureauth
 * (to be launched without a shell), and any necessary environment variables
 * if using npx
 */
export const azureAuthCommand = (): {
  command: string[];
  env: Record<string, string>;
} => {
  if (!memo) {
    if (isWsl()) {
      memo = ["azureauth.exe"];
    } else {
      const npm = platform() === "win32" ? windowsNpmCommand() : ["npm"];
      memo = [...npm, ...npmExecArgs];
    }
  }

  return { command: memo, env: npxEnv };
};
