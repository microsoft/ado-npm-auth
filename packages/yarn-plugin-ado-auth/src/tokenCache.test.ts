import { type Configuration, type Ident } from "@yarnpkg/core";
import {
  AzureAuthDeniedError,
  getAdoAadCredential,
  generateNpmrcPat,
} from "@microsoft/ado-npm-auth-lib";
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { getCache } from "./getToken.ts";
import { matchFeed } from "./aadTransport.ts";

vi.mock("@microsoft/ado-npm-auth-lib", () => ({
  getAdoAadCredential: vi.fn(),
  generateNpmrcPat: vi.fn(),
  isWsl: () => true,
  AzureAuthDeniedError: class extends Error {},
}));
const feed =
  "https://pkgs.dev.azure.com/example/_packaging/packages/npm/registry";
function config() {
  return new Map<string, unknown>(
    Object.entries({
      adoNpmAuthFeedPrefix: feed + "/",
      adoNpmAuthMode: "aad",
      adoNpmAuthToolPath: "native",
      adoNpmAuthTenantId: "tenant",
      npmRegistryServer: feed,
      npmRegistries: new Map(),
      npmScopes: new Map([
        ["configured", new Map([["npmAuthIdent", "configured-ident"]])],
      ]),
    }),
  ) as unknown as Configuration;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test("AAD defers to existing headers and effective Yarn credentials before running the tool", () => {
  const c = config();
  const cache = getCache(c);
  expect(cache.getHeader("previous", feed)).toBe("previous");
  expect(
    cache.getHeader(undefined, feed, { scope: "configured" } as Ident),
  ).toBeUndefined();
  const registries = c.get("npmRegistries") as Map<string, Map<string, string>>;
  registries.set(feed, new Map([["npmAuthToken", "configured-token"]]));
  expect(cache.getHeader(undefined, feed)).toBeUndefined();
  expect(cache.getHeader("unchanged", "https://registry.example.test")).toBe(
    "unchanged",
  );
  expect(getAdoAadCredential).not.toHaveBeenCalled();
  expect(generateNpmrcPat).not.toHaveBeenCalled();
});

test("shares in-flight credentials per configuration and refreshes five minutes before expiry", async () => {
  const a = getCache(config()),
    b = getCache(config());
  vi.mocked(getAdoAadCredential).mockImplementation(async () => ({
    token: "test",
    expiresAt: Date.now() + 600_000,
  }));
  await Promise.all([a.getToken(feed), a.getToken(feed + "/")]);
  expect(getAdoAadCredential).toHaveBeenCalledTimes(1);
  await b.getToken(feed);
  vi.advanceTimersByTime(299_000);
  await a.getToken(feed);
  expect(getAdoAadCredential).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(2000);
  await a.getToken(feed);
  expect(getAdoAadCredential).toHaveBeenCalledTimes(3);
});

test("retries a transient failure once but does not repeatedly prompt after a denial", async () => {
  const a = getCache(config());
  vi.mocked(getAdoAadCredential)
    .mockRejectedValueOnce(new Error("transient"))
    .mockRejectedValueOnce(new AzureAuthDeniedError("denied"));
  await expect(a.getToken(feed)).rejects.toThrow("transient");
  await expect(a.getToken(feed)).rejects.toThrow("transient");
  vi.advanceTimersByTime(5001);
  await expect(a.getToken(feed)).rejects.toThrow("denied");
  vi.advanceTimersByTime(100_000);
  await expect(a.getToken(feed)).rejects.toThrow("denied");
  expect(getAdoAadCredential).toHaveBeenCalledTimes(2);
  expect(generateNpmrcPat).not.toHaveBeenCalled();
});

test("requires a configured feed and compares prefix path segments, not arbitrary strings", () => {
  const sibling = feed.replace("/packages/", "/packages2/");
  expect(matchFeed(sibling, feed.split("/npm/")[0])).toBeUndefined();
  expect(
    matchFeed(
      feed.replace("pkgs.dev.azure.com", "pkgs.dev.azure.com.example"),
      "https://pkgs.dev.azure.com/",
    ),
  ).toBeUndefined();
  expect(() => matchFeed(feed, "")).toThrow(/nonempty/);
  const c = config();
  (c as unknown as Map<string, unknown>).set(
    "adoNpmAuthFeedPrefix",
    "https://pkgs.dev.azure.com/",
  );
  expect(getCache(c).getHeader(undefined, sibling)).toBeUndefined();
  expect(getCache(c).getHeader(undefined, feed)).toMatch(/^AdoNpmAuth /);
  expect(getAdoAadCredential).not.toHaveBeenCalled();
});
