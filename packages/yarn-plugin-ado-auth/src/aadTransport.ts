import { AsyncLocalStorage } from "node:async_hooks";
import { channel } from "node:diagnostics_channel";
import type { ClientRequest } from "node:http";
import { httpUtils, type WrapNetworkRequestInfo } from "@yarnpkg/core";

function httpsUrl(value: string) {
  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash
    )
      return url;
  } catch {
    // Not an absolute HTTPS URL.
  }
  return undefined;
}

export function matchFeed(
  registry: string,
  prefix: string,
): string | undefined {
  const filter = httpsUrl(prefix);
  if (!filter || filter.search)
    throw new Error("AAD mode requires a nonempty HTTPS adoNpmAuthFeedPrefix");
  const url = httpsUrl(registry);
  if (!url || url.search || url.origin !== filter.origin) return undefined;
  const path = url.pathname.replace(/\/$/, "");
  const prefixPath = filter.pathname.replace(/\/$/, "");
  if (prefixPath && path !== prefixPath && !path.startsWith(`${prefixPath}/`))
    return undefined;
  const legacy = /^[a-z0-9-]+\.pkgs\.visualstudio\.com$/i.test(url.hostname);
  if (!legacy && url.hostname !== "pkgs.dev.azure.com") return undefined;
  const parts = path.split("/").slice(1);
  if (!legacy && !/^[a-z0-9-]+$/i.test(parts.shift() ?? "")) return undefined;
  if (parts.length === 5 && parts[0]) parts.shift(); // project-scoped feed
  if (
    parts.length !== 4 ||
    parts[0] !== "_packaging" ||
    !parts[1] ||
    parts[2] !== "npm" ||
    parts[3] !== "registry" ||
    /%2f|%5c|%25/i.test(path)
  )
    return undefined;
  return url.origin + path;
}

function withinFeed(url: URL, feed: string) {
  // Scoped package names legitimately contain %2f, but may not encode traversal.
  try {
    const path = decodeURIComponent(url.pathname);
    if (
      path.includes("\\") ||
      path.includes("%") ||
      path.split("/").some((part) => part === ".." || part === ".")
    )
      return false;
  } catch {
    return false;
  }
  const target = url.origin + url.pathname;
  return target === feed || target.startsWith(`${feed}/`);
}

function isDelivery(url: URL) {
  return (
    url.hostname.endsWith(".vsblob.vsassets.io") ||
    url.hostname.endsWith(".blob.core.windows.net")
  );
}

type BoundRequest = {
  feed: string;
  marker: string;
  token: string;
  info: WrapNetworkRequestInfo;
};
const requests = new AsyncLocalStorage<BoundRequest>();
const denied =
  "Refused an AAD download outside its configured Azure Artifacts feed";

// Yarn's hook sees the initial URL, not redirects. Give Yarn an inert marker;
// supply the real header only on the TLS request to the selected feed. This
// keeps Yarn's own proxy, retries, conditional metadata cache and fetcher intact.
function bindAuthorization(message: unknown) {
  const bound = requests.getStore();
  if (!bound) return;
  const { request } = message as { request: ClientRequest };
  if (request.method === "CONNECT" && !request.hasHeader("authorization"))
    return;
  try {
    const authority = request.getHeader("host");
    const url = httpsUrl(`${request.protocol}//${authority}${request.path}`);
    if (
      request.method !== "GET" ||
      !url ||
      url.hostname !== request.host ||
      !request.path.startsWith("/") ||
      !httpUtils.getNetworkSettings(url, bound.info).enableNetwork
    ) {
      throw new Error(denied);
    }
    if (
      withinFeed(url, bound.feed) &&
      request.getHeader("authorization") === bound.marker
    ) {
      request.setHeader("authorization", `Bearer ${bound.token}`);
    } else if (isDelivery(url)) {
      request.removeHeader("authorization");
      request.removeHeader("cookie");
    } else {
      throw new Error(denied);
    }
  } catch {
    // A diagnostics subscriber must not throw into Node's event dispatch.
    request.destroy(new Error(denied));
  }
}

const created = channel("http.client.request.created");
let active = 0;
export async function fetchWithAad(
  executor: () => Promise<httpUtils.Response>,
  info: WrapNetworkRequestInfo,
  feed: string,
  marker: string,
  acquire: () => Promise<string>,
) {
  const initial = httpsUrl(String(info.target));
  if (
    !initial ||
    !withinFeed(initial, feed) ||
    info.method !== httpUtils.Method.GET ||
    !info.configuration.get("enableStrictSsl")
  )
    throw new Error(denied);
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (!(major >= 24 || (major === 22 && minor >= 12))) {
    throw new Error(
      "Generated AAD credentials require Node 22.12+ LTS or Node 24+",
    );
  }
  if (!httpUtils.getNetworkSettings(initial, info).enableNetwork)
    throw new Error("Network access to the Azure Artifacts feed is disabled");
  const token = await acquire();
  if (active++ === 0) created.subscribe(bindAuthorization);
  try {
    return await requests.run({ feed, marker, token, info }, executor);
  } catch (error) {
    const status = (error as { response?: { statusCode?: number } })?.response
      ?.statusCode;
    throw new Error(
      `Azure Artifacts download failed${Number.isInteger(status) ? ` (HTTP ${status})` : ""}; check feed permissions, network policy and redirect destination`,
    );
  } finally {
    if (--active === 0) created.unsubscribe(bindAuthorization);
  }
}
