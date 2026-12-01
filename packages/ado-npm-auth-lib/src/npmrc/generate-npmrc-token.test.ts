import { platform } from "node:os";
import { beforeEach, expect, test, vi } from "vitest";
import { aadToken, type AadTokenOptions } from "../azureauth/aadToken.js";
import { generateNpmrcToken } from "./generate-npmrc-token.js";

vi.mock("node:os", () => ({ platform: vi.fn() }));
vi.mock("../azureauth/aadToken.js", () => ({ aadToken: vi.fn() }));

const options: AadTokenOptions = {
  resource: "test-resource",
  client: "test-client",
  tenant: "test-tenant",
  output: "json",
  mode: "broker",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(platform).mockReturnValue("win32");
  vi.mocked(aadToken).mockResolvedValue({
    user: "test-user",
    display_name: "Test User",
    token: "test-token",
    expiration_date: "2026-12-01T00:00:00Z",
  });
});

test.each(["win32", "darwin"] as const)(
  "extracts the token and forwards configuration on %s",
  async (hostPlatform) => {
    vi.mocked(platform).mockReturnValue(hostPlatform);

    await expect(generateNpmrcToken(options)).resolves.toBe("test-token");

    expect(aadToken).toHaveBeenCalledExactlyOnceWith(options, undefined);
  },
);

test("forwards a custom azureauth location", async () => {
  await expect(generateNpmrcToken(options, "custom-azureauth")).resolves.toBe(
    "test-token",
  );

  expect(aadToken).toHaveBeenCalledExactlyOnceWith(options, "custom-azureauth");
});

test("rejects unsupported platforms without requesting a token", async () => {
  vi.mocked(platform).mockReturnValue("linux");

  await expect(generateNpmrcToken(options)).rejects.toThrow(
    "Platform linux is not supported for ADO authentication with Token",
  );
  expect(aadToken).not.toHaveBeenCalled();
});

test("propagates token acquisition errors", async () => {
  const error = new Error("authentication failed");
  vi.mocked(aadToken).mockRejectedValue(error);

  await expect(generateNpmrcToken(options)).rejects.toBe(error);
});
