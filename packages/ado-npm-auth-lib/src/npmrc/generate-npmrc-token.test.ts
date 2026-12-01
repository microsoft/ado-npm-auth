import { platform } from "node:os";
import { beforeEach, expect, test, vi } from "vitest";
import { adoToken, type AdoTokenOptions } from "../azureauth/adoToken.js";
import { generateNpmrcToken } from "./generate-npmrc-token.js";

vi.mock("node:os", () => ({ platform: vi.fn() }));
vi.mock("../azureauth/adoToken.js", () => ({ adoToken: vi.fn() }));

const options: AdoTokenOptions = {
  resource: "test-resource",
  client: "test-client",
  tenant: "test-tenant",
  output: "json",
  mode: "broker",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(platform).mockReturnValue("win32");
  vi.mocked(adoToken).mockResolvedValue({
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

    expect(adoToken).toHaveBeenCalledExactlyOnceWith(options, undefined);
  },
);

test("forwards a custom AzureAuth location", async () => {
  await expect(generateNpmrcToken(options, "custom-azureauth")).resolves.toBe(
    "test-token",
  );

  expect(adoToken).toHaveBeenCalledExactlyOnceWith(options, "custom-azureauth");
});

test("rejects unsupported platforms without requesting a token", async () => {
  vi.mocked(platform).mockReturnValue("linux");

  await expect(generateNpmrcToken(options)).rejects.toThrow(
    "Platform linux is not supported for ADO authentication with Token",
  );
  expect(adoToken).not.toHaveBeenCalled();
});

test("propagates token acquisition errors", async () => {
  const error = new Error("authentication failed");
  vi.mocked(adoToken).mockRejectedValue(error);

  await expect(generateNpmrcToken(options)).rejects.toBe(error);
});
