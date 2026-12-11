import { platform } from "node:os";
import { beforeEach, expect, test, vi } from "vitest";
import { isWsl } from "../utils/is-wsl.js";
import { adoPat } from "../azureauth/ado.js";
import { credentialProviderPat } from "./nugetCredentialProvider.js";
import { generateNpmrcPat } from "./generate-npmrc-pat.js";

vi.mock("node:os", async (original) => ({
  ...(await original<typeof import("node:os")>()),
  platform: vi.fn(),
}));
vi.mock("../utils/is-wsl.js", () => ({ isWsl: vi.fn() }));
vi.mock("../azureauth/ado.js", () => ({ adoPat: vi.fn() }));
vi.mock("./nugetCredentialProvider.js", () => ({
  credentialProviderPat: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(platform).mockReturnValue("linux");
});
test("WSL forwards tenant and domain to the native executable", async () => {
  vi.mocked(isWsl).mockReturnValue(true);
  vi.mocked(adoPat).mockResolvedValue({ token: "pat" } as Awaited<
    ReturnType<typeof adoPat>
  >);
  await expect(
    generateNpmrcPat("org", "feed", false, "tool.exe", {
      tenant: "tenant",
      domain: "example.test",
    }),
  ).resolves.toBe("pat");
  expect(adoPat).toHaveBeenCalledWith(
    expect.objectContaining({ tenant: "tenant", domain: "example.test" }),
    "tool.exe",
  );
});
test("native Linux rejects overrides, retaining the existing provider without them", async () => {
  await expect(
    generateNpmrcPat("org", "feed", false, undefined, {
      domain: "example.test",
    }),
  ).rejects.toThrow(/native Linux/);
  expect(credentialProviderPat).not.toHaveBeenCalled();
  vi.mocked(credentialProviderPat).mockResolvedValue({
    Username: "test",
    Password: "pat",
  });
  await expect(generateNpmrcPat("org", "feed")).resolves.toBe("pat");
});
