import { spawnSync } from "node:child_process";
import { beforeEach, expect, test, vi } from "vitest";
import { execFile } from "../utils/exec.js";
import * as utils from "../utils/is-wsl.js";
import type { AdoPatResponse } from "./ado.js";
import { adoPat } from "./ado.js";
import {
  azureAuthCommand,
  clearMemo as clearAuthMemo,
} from "./azureauth-command.js";

vi.mock("node:child_process", async () => {
  return {
    spawnSync: vi.fn(),
  };
});

vi.mock("./is-azureauth-installed.js", async () => {
  return {
    isAzureAuthInstalled: vi.fn(() => true),
  };
});

vi.mock("../utils/exec.js", async () => {
  return {
    execFile: vi.fn(),
  };
});

vi.mock("./azureauth-command.js", async () => {
  return {
    clearMemo: vi.fn(),
    azureAuthCommand: vi.fn(() => ({
      command: ["npm", "exec", "--silent", "--yes", "azureauth", "--"],
      env: {},
    })),
  };
});

vi.mock("../utils/is-wsl.js", async () => {
  return {
    isWsl: vi.fn(),
  };
});

vi.mock("./is-supported-platform-and-architecture.js", async () => {
  return {
    isSupportedPlatformAndArchitecture: vi.fn(() => true),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  clearAuthMemo();
  vi.mocked(azureAuthCommand).mockImplementation(() =>
    utils.isWsl()
      ? { command: ["azureauth.exe"], env: {} }
      : {
          command: ["npm", "exec", "--silent", "--yes", "azureauth", "--"],
          env: {},
        },
  );
});

test("it should spawn azureauth", async () => {
  vi.mocked(utils.isWsl).mockReturnValue(false);
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: '{ "token": "foobarabc123" }',
      stderr: "",
    }) as any,
  );

  const results = (await adoPat({
    promptHint: "hint",
    organization: "org",
    displayName: "test-display",
    scope: ["foobar"],
    output: "json",
    domain: "baz.com",
    tenant: "example-tenant",
    timeout: "200",
  })) as AdoPatResponse;

  expect(execFile).toHaveBeenCalledWith(
    "npm",
    [
      ...["exec", "--silent", "--yes", "azureauth", "--", "ado", "pat"],
      ...["--prompt-hint", "hint", "--organization", "org"],
      ...["--display-name", "test-display", "--scope", "foobar"],
      ...[
        "--output",
        "json",
        "--domain",
        "baz.com",
        "--tenant",
        "example-tenant",
        "--timeout",
        "200",
      ],
    ],
    expect.anything(),
  );
  expect(results.token).toBe("foobarabc123");
});

test("it should spawnSync azureauth on wsl", async () => {
  vi.mocked(spawnSync).mockReturnValue({
    status: 0,
    stdout: '{ "token": "foobarabc123" }',
  } as any);
  vi.mocked(utils.isWsl).mockReturnValue(true);

  const results = (await adoPat({
    promptHint: "hint with spaces, commas: and more",
    organization: "org",
    displayName: "test-display",
    scope: ["foobar", "vso.packaging"],
    output: "json",
    mode: "broker",
    domain: "baz.com",
    timeout: "200",
  })) as AdoPatResponse;

  expect(spawnSync).toHaveBeenCalledWith(
    "azureauth.exe",
    [
      "ado",
      "pat",
      "--prompt-hint",
      "hint with spaces, commas: and more",
      "--organization",
      "org",
      "--display-name",
      "test-display",
      "--scope",
      "foobar",
      "--scope",
      "vso.packaging",
      "--output",
      "json",
      "--mode",
      "broker",
      "--domain",
      "baz.com",
      "--timeout",
      "200",
    ],
    expect.anything(),
  );
  expect(results.token).toBe("foobarabc123");
});

test("it should handle errors on wsl if azureauth exit code is not 0", async () => {
  vi.mocked(utils.isWsl).mockReturnValue(true);
  vi.mocked(spawnSync).mockReturnValue({
    status: 1,
    stdout: "",
    stderr: "an error",
  } as any);

  await expect(
    adoPat({
      promptHint: "hint",
      organization: "org",
      displayName: "test-display",
      scope: ["foobar"],
      output: "json",
      domain: "baz.com",
      timeout: "200",
    }),
  ).rejects.toThrow("Failed to get ADO PAT");
});

test("it should handle errors on wsl if azureauth has stderr output", async () => {
  vi.mocked(utils.isWsl).mockReturnValue(true);
  vi.mocked(spawnSync).mockReturnValue({
    status: 0,
    stdout: "",
    stderr: "an error",
  } as any);

  await expect(
    adoPat({
      promptHint: "hint",
      organization: "org",
      displayName: "test-display",
      scope: ["foobar"],
      output: "json",
      domain: "baz.com",
      timeout: "200",
    }),
  ).rejects.toThrow("Failed to get ADO PAT");
});

test("it should handle json errors", async () => {
  vi.mocked(utils.isWsl).mockReturnValue(false);
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: "an error",
      stderr: "",
    }) as any,
  );

  await expect(
    adoPat({
      promptHint: "hint",
      organization: "org",
      displayName: "test-display",
      scope: ["foobar"],
      output: "json",
      domain: "baz.com",
      timeout: "200",
    }),
  ).rejects.toThrow("Failed to parse azureauth JSON output");
});

test("it should handle errors from azureauth-cli", async () => {
  vi.mocked(utils.isWsl).mockReturnValue(false);
  vi.mocked(execFile).mockReturnValue(
    Promise.resolve({
      stdout: "",
      stderr: "an error",
    }) as any,
  );

  await expect(
    adoPat({
      promptHint: "hint",
      organization: "org",
      displayName: "test-display",
      scope: ["foobar"],
      output: "json",
      domain: "baz.com",
      timeout: "200",
    }),
  ).rejects.toThrow("Failed to get ADO PAT");
});

const validOptions = {
  promptHint: "hint",
  organization: "org",
  displayName: "test-display",
  scope: ["foobar"],
};

test.each([
  [
    "organization",
    { organization: "org&calc" },
    "Invalid Azure DevOps organization",
  ],
  [
    "organization",
    { organization: "org && whoami" },
    "Invalid Azure DevOps organization",
  ],
  [
    "organization",
    { organization: "org|whoami" },
    "Invalid Azure DevOps organization",
  ],
  [
    "organization",
    { organization: "org^&calc" },
    "Invalid Azure DevOps organization",
  ],
  [
    "prompt-hint",
    { promptHint: 'hint" & calc & "' },
    "Invalid value for --prompt-hint",
  ],
  [
    "display-name",
    { displayName: "name;id" },
    "Invalid value for --display-name",
  ],
  ["scope", { scope: ["vso.packaging|id"] }, "Invalid value for --scope"],
  ["domain", { domain: "$(id)" }, "Invalid value for --domain"],
  ["tenant", { tenant: "invalid tenant" }, "Invalid value for --tenant"],
])(
  "rejects unsafe %s values before executing azureauth",
  async (_name, overrides, message) => {
    vi.mocked(utils.isWsl).mockReturnValue(false);

    await expect(adoPat({ ...validOptions, ...overrides })).rejects.toThrow(
      message,
    );
    expect(execFile).not.toHaveBeenCalled();
    expect(spawnSync).not.toHaveBeenCalled();
  },
);
