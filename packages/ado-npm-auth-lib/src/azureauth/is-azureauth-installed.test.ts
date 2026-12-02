import { expect, test, vi, beforeEach } from "vitest";
import { isAzureAuthInstalled, clearMemo } from "./is-azureauth-installed.js";
import { clearMemo as clearAuthMemo } from "./azureauth-command.js";
import { execFile } from "../utils/exec.js";
import * as utils from "../utils/is-wsl.js";

vi.mock("../utils/is-wsl.js", async () => {
  return {
    isWsl: vi.fn(),
  };
});

vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:os")>()),
  platform: vi.fn(() => "darwin"),
}));

vi.mock("../utils/exec.js", async () => {
  return {
    execFile: vi.fn(),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  clearAuthMemo();
  clearMemo();
});

test("when azure auth is not installed", async () => {
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: "",
      stderr: "",
    }) as any,
  );
  vi.mocked(utils.isWsl).mockReturnValue(false);

  const azureAuthInstalled = await isAzureAuthInstalled();

  expect(vi.mocked(execFile)).toBeCalled();

  expect(azureAuthInstalled).toBe(false);
});

test("when azure auth is installed", async () => {
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: "0.8.5",
      stderr: "",
    }) as any,
  );
  vi.mocked(utils.isWsl).mockReturnValue(false);

  const azureAuthInstalled = await isAzureAuthInstalled();

  expect(vi.mocked(execFile)).toBeCalled();

  expect(azureAuthInstalled).toBe(true);
});

test("when azure auth is installed on windows", async () => {
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: "0.8.5",
      stderr: "",
    }) as any,
  );
  vi.mocked(utils.isWsl).mockReturnValue(true);

  const azureAuthInstalled = await isAzureAuthInstalled();

  expect(vi.mocked(execFile)).toBeCalled();
  expect(vi.mocked(execFile)).toBeCalledWith("azureauth.exe", ["--version"], {
    env: expect.any(Object),
  });

  expect(azureAuthInstalled).toBe(true);
});
