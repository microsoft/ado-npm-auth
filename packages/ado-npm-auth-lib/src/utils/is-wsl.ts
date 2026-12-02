import { release, platform } from "node:os";

/**
 * Determine if the current machine's platform is WSL
 * @returns if the current platform is WSL
 */
export const isWsl = () => {
  return platform() === "linux" && release().toLowerCase().includes("wsl");
};
