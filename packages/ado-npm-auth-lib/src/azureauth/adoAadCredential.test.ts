import { beforeEach, expect, test, vi } from "vitest";
import { aadToken, type AadTokenResponse } from "./aadToken.js";
import { getAdoAadCredential } from "./adoAadCredential.js";

vi.mock("./aadToken.js", () => ({ aadToken: vi.fn() }));
const options = {
  tenant: "00000000-0000-0000-0000-000000000001",
  username: "Example@example.test",
  domain: "example.test",
};
const expires = Math.floor(Date.now() / 1000) + 3600;
const response = {
  user: "example@example.test",
  display_name: "Example",
  token: "test-token",
  expiration_date: String(expires),
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(aadToken).mockResolvedValue(response);
});

test("binds the DevOps audience, selected account, local tool and real Unix expiry", async () => {
  await expect(getAdoAadCredential(options, "native-tool")).resolves.toEqual({
    token: "test-token",
    expiresAt: expires * 1000,
  });
  expect(aadToken).toHaveBeenCalledWith(
    {
      tenant: options.tenant,
      domain: options.domain,
      client: "872cd9fa-d31f-45e0-9eab-6e460a02d1f1",
      resource: "499b84ac-1321-427f-aa17-267ca6975798",
      output: "json",
    },
    "native-tool",
  );
});
test.each([
  { user: "other@example.test" },
  { expiration_date: "1" },
  { expiration_date: "invalid" },
  { token: "" },
])("rejects unexpected account or unusable credentials", async (overrides) => {
  vi.mocked(aadToken).mockResolvedValue({
    ...response,
    ...overrides,
  } as AadTokenResponse);
  await expect(getAdoAadCredential(options, "native-tool")).rejects.toThrow(
    /different account|invalid or expired/,
  );
});
test("requires explicit tenant and tool before invoking AzureAuth", async () => {
  await expect(
    getAdoAadCredential({ ...options, tenant: "" }, "native-tool"),
  ).rejects.toThrow(/tenant GUID/);
  await expect(getAdoAadCredential(options, "")).rejects.toThrow(/installed/);
  expect(aadToken).not.toHaveBeenCalled();
});
