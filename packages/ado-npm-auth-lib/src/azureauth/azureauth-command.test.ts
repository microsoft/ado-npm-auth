import { existsSync } from "node:fs";
import { platform } from "node:os";
import { dirname, join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import * as utils from "../utils/is-wsl.js";
import { azureAuthCommand, clearMemo } from "./azureauth-command.js";

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  existsSync: vi.fn(),
}));

vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:os")>()),
  platform: vi.fn(),
}));

vi.mock("../utils/is-wsl.js", async () => ({
  isWsl: vi.fn(() => false),
}));

const npmExecArgs = ["exec", "--silent", "--yes", "azureauth", "--"];

beforeEach(() => {
  vi.clearAllMocks();
  clearMemo();
});

test("uses npm directly on macOS", () => {
  vi.mocked(platform).mockReturnValue("darwin");

  expect(azureAuthCommand().command).toEqual(["npm", ...npmExecArgs]);
});

test("runs npm-cli.js with node on Windows instead of the npm.cmd shim", () => {
  vi.mocked(platform).mockReturnValue("win32");
  const npmCli = join(
    dirname(process.execPath),
    "node_modules",
    "npm",
    "bin",
    "npm-cli.js",
  );
  vi.mocked(existsSync).mockImplementation((path) => path === npmCli);

  expect(azureAuthCommand().command).toEqual([
    process.execPath,
    npmCli,
    ...npmExecArgs,
  ]);
});

test("throws on Windows when npm-cli.js cannot be found", () => {
  vi.mocked(platform).mockReturnValue("win32");
  vi.mocked(existsSync).mockReturnValue(false);

  expect(() => azureAuthCommand()).toThrowError("Unable to locate npm-cli.js");
});

test("uses azureauth.exe on WSL", () => {
  vi.mocked(utils.isWsl).mockReturnValue(true);

  expect(azureAuthCommand().command).toEqual(["azureauth.exe"]);
});
