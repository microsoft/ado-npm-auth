import { type Hooks, type Plugin } from "@yarnpkg/core";
import { type GetAuthHeaderOptions, getCache } from "./getToken.ts";
import { getConfiguration } from "./configuration.ts";

/**
 * Called when getting the authentication header for a request to the npm registry.
 * You can use this mechanism to dynamically query a CLI for the credentials for a
 * specific registry.
 */
async function getNpmAuthenticationHeader(
  currentHeader: string | undefined,
  registry: string,
  options: GetAuthHeaderOptions,
): Promise<string | undefined> {
  return getCache(options.configuration).getHeader(
    currentHeader,
    registry,
    options.ident,
  );
}

/**
 * The plugin definition.
 */
const plugin: Plugin<
  Hooks & { getNpmAuthenticationHeader: typeof getNpmAuthenticationHeader }
> = {
  /**
   * Add the plugin configuration options
   */
  configuration: getConfiguration(),

  /**
   * Add a hook to authenticate on demand with npm feeds
   */
  hooks: {
    getNpmAuthenticationHeader,
    wrapNetworkRequest: async (executor, info) =>
      getCache(info.configuration).wrapRequest(executor, info),
  },
};

// eslint-disable-next-line no-restricted-exports
export default plugin;
