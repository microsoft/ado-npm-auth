import { channel } from "node:diagnostics_channel";
import {
  httpUtils,
  type Configuration,
  type WrapNetworkRequestInfo,
} from "@yarnpkg/core";
import { expect, test, vi } from "vitest";
import { fetchWithAad } from "./aadTransport.ts";

const feed =
  "https://pkgs.dev.azure.com/example/_packaging/packages/npm/registry";
const marker = "AdoNpmAuth request-marker";
const conf = new Map<string, unknown>([
  ["enableNetwork", true],
  ["enableStrictSsl", true],
  ["networkSettings", new Map()],
]) as unknown as Configuration;
const info: WrapNetworkRequestInfo = {
  configuration: conf,
  target: feed + "/example",
  method: httpUtils.Method.GET,
  body: null,
};
const response = { body: Buffer.from("package"), headers: {}, statusCode: 200 };
function outgoing(host: string, path: string, authorization?: string) {
  const headers = new Map<string, string>([["host", host]]);
  if (authorization) headers.set("authorization", authorization);
  const request = {
    host,
    path,
    protocol: "https:",
    method: "GET",
    getHeader: (k: string) => headers.get(k),
    hasHeader: (k: string) => headers.has(k),
    setHeader: (k: string, v: string) => headers.set(k, v),
    removeHeader: (k: string) => headers.delete(k),
    destroy: vi.fn(),
  };
  channel("http.client.request.created").publish({ request });
  return request;
}

test("rejects foreign initial targets and non-download requests before acquiring credentials", async () => {
  const acquire = vi.fn();
  for (const opts of [
    { target: "https://registry.example.test/archive" },
    { target: feed + "/%2e%2e%2fother" },
    { method: httpUtils.Method.PUT },
  ]) {
    await expect(
      fetchWithAad(
        async () => response,
        { ...info, ...opts },
        feed,
        marker,
        acquire,
      ),
    ).rejects.toThrow(/Refused/);
  }
  expect(acquire).not.toHaveBeenCalled();
});

const [major, minor] = process.versions.node.split(".").map(Number);
test.skipIf(!(major >= 24 || (major === 22 && minor >= 12)))(
  "binds a credential per hop without replacing Yarn's executor or touching unrelated requests",
  async () => {
    const executor = vi.fn(async () => {
      const host = new URL(feed).hostname;
      expect(
        outgoing(
          host,
          new URL(feed).pathname + "/@scope%2fpackage",
          marker,
        ).getHeader("authorization"),
      ).toBe("Bearer test-only");
      const sibling = outgoing(
        host,
        "/example/_packaging/other/npm/registry/pkg",
        marker,
      );
      expect(sibling.destroy).toHaveBeenCalled();
      expect(sibling.getHeader("authorization")).toBe(marker);
      const delivery = outgoing(
        "storage.blob.core.windows.net",
        "/artifact",
        marker,
      );
      expect(delivery.getHeader("authorization")).toBeUndefined();
      expect(delivery.destroy).not.toHaveBeenCalled();
      expect(outgoing("elsewhere.test", "/package").destroy).toHaveBeenCalled();
      return response;
    });
    await expect(
      fetchWithAad(executor, info, feed, marker, async () => "test-only"),
    ).resolves.toBe(response);
    expect(
      outgoing("elsewhere.test", "/unrelated").destroy,
    ).not.toHaveBeenCalled();
  },
);
