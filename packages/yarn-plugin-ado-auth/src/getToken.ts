import { type Configuration, type Ident } from "@yarnpkg/core";
import { TokenCache } from "./tokenCache.ts";

/** not correctly exported so redefined here */
export type GetAuthHeaderOptions = {
  configuration: Configuration;
  ident?: Ident;
};

/**
 * Get the token for the given registry, using caching to avoid multiple calls, initializing
 * the cache on first use.
 */
const caches = new WeakMap<Configuration, TokenCache>();
export function getCache(configuration: Configuration) {
  let cache = caches.get(configuration);
  if (!cache) {
    cache = new TokenCache(configuration);
    caches.set(configuration, cache);
  }
  return cache;
}
export const getToken = (options: GetAuthHeaderOptions, registry: string) =>
  getCache(options.configuration).getToken(registry, options.ident);
