import { spawnSync } from "node:child_process";
import { arch, platform } from "node:os";
import { beforeEach, expect, test, vi } from "vitest";
import { execFile } from "../utils/exec.js";
import { isWsl } from "../utils/is-wsl.js";
import { aadToken, type AadTokenOptions } from "./aadToken.js";
import {
  azureAuthCommand,
  clearMemo as clearAuthMemo,
} from "./azureauth-command.js";
import { isAzureAuthInstalled } from "./is-azureauth-installed.js";
import { isSupportedPlatformAndArchitecture } from "./is-supported-platform-and-architecture.js";

vi.mock("node:child_process", () => ({ spawnSync: vi.fn() }));
vi.mock("../utils/exec.js", () => ({ execFile: vi.fn() }));
vi.mock("./azureauth-command.js", () => ({
  clearMemo: vi.fn(),
  azureAuthCommand: vi.fn(() => ({
    command: ["npm", "exec", "--silent", "--yes", "azureauth", "--"],
    env: { npm_config_registry: "https://registry.npmjs.org" },
  })),
}));
vi.mock("../utils/is-wsl.js", () => ({ isWsl: vi.fn() }));
vi.mock("./is-azureauth-installed.js", () => ({
  isAzureAuthInstalled: vi.fn(),
}));
vi.mock("./is-supported-platform-and-architecture.js", () => ({
  isSupportedPlatformAndArchitecture: vi.fn(),
}));

const options: AadTokenOptions = {
  resource: "test-resource",
  client: "test-client",
  tenant: "test-tenant",
};
const response = {
  user: "test-user",
  display_name: "Test User",
  token: "test-token",
  expiration_date: "1796083200",
};

beforeEach(() => {
  vi.resetAllMocks();
  clearAuthMemo();
  vi.mocked(isSupportedPlatformAndArchitecture).mockReturnValue(true);
  vi.mocked(isAzureAuthInstalled).mockResolvedValue(true);
  vi.mocked(isWsl).mockReturnValue(false);
  vi.mocked(azureAuthCommand).mockImplementation(
    (): ReturnType<typeof azureAuthCommand> =>
      isWsl()
        ? { command: ["azureauth.exe"], env: {} }
        : {
            command: ["npm", "exec", "--silent", "--yes", "azureauth", "--"],
            env: { npm_config_registry: "https://registry.npmjs.org" },
          },
  );
  vi.mocked(execFile).mockResolvedValue({ stdout: "test-token", stderr: "" });
  vi.mocked(spawnSync).mockReturnValue({
    pid: 123,
    output: [],
    stdout: JSON.stringify(response),
    stderr: "",
    status: 0,
    signal: null,
  });
});

test("returns raw output and passes required AAD arguments through npm", async () => {
  await expect(aadToken(options)).resolves.toBe("test-token");

  expect(execFile).toHaveBeenCalledExactlyOnceWith(
    "npm",
    [
      ...["exec", "--silent", "--yes", "azureauth", "--", "aad"],
      ...["--resource", "test-resource", "--client", "test-client"],
      ...["--tenant", "test-tenant"],
    ],
    {
      env: expect.objectContaining({
        npm_config_registry: "https://registry.npmjs.org",
      }),
    },
  );
  expect(spawnSync).not.toHaveBeenCalled();
});

test("passes optional AAD arguments and parses JSON output", async () => {
  vi.mocked(execFile).mockResolvedValue({
    stdout: JSON.stringify(response),
    stderr: "a warning",
  });

  await expect(
    aadToken({
      ...options,
      domain: "example.com",
      output: "json",
      mode: "devicecode",
      timeout: "200",
    }),
  ).resolves.toEqual(response);

  expect(execFile).toHaveBeenCalledExactlyOnceWith(
    "npm",
    [
      ...["exec", "--silent", "--yes", "azureauth", "--", "aad"],
      ...["--resource", "test-resource", "--client", "test-client"],
      ...["--tenant", "test-tenant", "--domain", "example.com"],
      ...["--output", "json", "--mode", "devicecode", "--timeout", "200"],
    ],
    expect.anything(),
  );
});

test("uses a custom executable with the current environment", async () => {
  await expect(aadToken(options, "custom-azureauth")).resolves.toBe(
    "test-token",
  );

  expect(execFile).toHaveBeenCalledExactlyOnceWith(
    "custom-azureauth",
    [
      ...["aad", "--resource", "test-resource", "--client", "test-client"],
      ...["--tenant", "test-tenant"],
    ],
    { env: process.env },
  );
});

test.each([
  [undefined, "azureauth.exe"],
  ["custom-azureauth.exe", "custom-azureauth.exe"],
])("spawns azureauth on WSL with location %s", async (location, executable) => {
  vi.mocked(isWsl).mockReturnValue(true);

  await expect(
    aadToken(
      {
        ...options,
        resource: "api://resource-id",
        domain: "example.com",
        output: "json",
        mode: "broker",
        timeout: "200",
      },
      location,
    ),
  ).resolves.toEqual(response);

  expect(spawnSync).toHaveBeenCalledExactlyOnceWith(
    executable,
    [
      "aad",
      "--resource",
      "api://resource-id",
      "--client",
      "test-client",
      "--tenant",
      "test-tenant",
      "--domain",
      "example.com",
      "--output",
      "json",
      "--mode",
      "broker",
      "--timeout",
      "200",
    ],
    { encoding: "utf-8" },
  );
  expect(execFile).not.toHaveBeenCalled();
});

test.each([0, 1])("rejects WSL failures with exit code %s", async (status) => {
  vi.mocked(isWsl).mockReturnValue(true);
  vi.mocked(spawnSync).mockReturnValue({
    pid: 123,
    output: [],
    stdout: "",
    stderr: "authentication failed",
    status,
    signal: null,
  });

  await expect(aadToken(options)).rejects.toThrow("Failed to get AAD token");
});

test("reports command execution errors", async () => {
  vi.mocked(execFile).mockRejectedValue(new Error("command failed"));

  await expect(aadToken(options)).rejects.toThrow("Failed to get AAD token");
});

test("rejects stderr without a token", async () => {
  vi.mocked(execFile).mockResolvedValue({
    stdout: "",
    stderr: "authentication failed",
  });

  await expect(aadToken(options)).rejects.toThrow("Failed to get AAD token");
});

test("rejects malformed JSON output", async () => {
  vi.mocked(execFile).mockResolvedValue({ stdout: "invalid json", stderr: "" });

  await expect(aadToken({ ...options, output: "json" })).rejects.toThrow(
    "Failed to parse azureauth JSON output",
  );
});

test("reports a missing azureauth installation after a command failure", async () => {
  vi.mocked(execFile).mockRejectedValue(new Error("command not found"));
  vi.mocked(isAzureAuthInstalled).mockResolvedValue(false);

  await expect(aadToken(options)).rejects.toThrow("azureauth is not installed");
});

test("does not print child output or probe npm when the selected native binary fails", async () => {
  vi.mocked(execFile).mockRejectedValue(new Error("private diagnostic"));
  await expect(aadToken(options, "native-tool")).rejects.toThrow(
    /^Failed to get AAD token; check the azureauth executable, account and tenant$/,
  );
  expect(isAzureAuthInstalled).not.toHaveBeenCalled();
  expect(azureAuthCommand).not.toHaveBeenCalled();
});

test("rejects unsupported platforms before executing azureauth", async () => {
  vi.mocked(isSupportedPlatformAndArchitecture).mockReturnValue(false);

  await expect(aadToken(options)).rejects.toThrow(
    `azureauth is not supported for platform ${platform()} and architecture ${arch()}`,
  );
  expect(execFile).not.toHaveBeenCalled();
  expect(spawnSync).not.toHaveBeenCalled();
  expect(isAzureAuthInstalled).not.toHaveBeenCalled();
});

test.each([
  ["resource", "res & calc"],
  ["client", "client|whoami"],
  ["tenant", "tenant;id"],
  ["domain", "example.com^&calc"],
  ["timeout", "$(id)"],
] as const)(
  "rejects unsafe %s values before executing azureauth",
  async (name, value) => {
    await expect(aadToken({ ...options, [name]: value })).rejects.toThrow(
      `Invalid value for --${name}`,
    );
    expect(execFile).not.toHaveBeenCalled();
    expect(spawnSync).not.toHaveBeenCalled();
  },
);
