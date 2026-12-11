import {
  type Configuration,
  type Ident,
  StreamReport,
  formatUtils,
  type WrapNetworkRequestInfo,
  type httpUtils,
} from "@yarnpkg/core";
import {
  getOrganizationFromFeedUrl,
  generateNpmrcPat,
  getAdoAadCredential,
  AzureAuthDeniedError,
  type AadCredential,
  isWsl,
} from "@microsoft/ado-npm-auth-lib";
import { loadConfiguration } from "./configuration.ts";
import { getConfigMap, getConfigString, type MapLike } from "./utils.ts";
import { spawnSync } from "node:child_process";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { fetchWithAad, matchFeed } from "./aadTransport.ts";

/**
 * A simple in-memory cache for tokens per registry. This will attempt to load tokens from the
 * existing settings first, and if not found, will use the ADO CLI to get a new token.
 */
export class TokenCache {
  private configuration: Configuration;
  private prefix: string;
  private readonly settings: ReturnType<typeof loadConfiguration>;
  private readonly markers = new Map<string, string>();
  private readonly aad = new Map<
    string,
    {
      credential?: AadCredential;
      pending?: Promise<string>;
      error?: Error;
      retryAt?: number;
      attempts: number;
    }
  >();
  private cache: Record<string, string | Promise<string>> = {};

  constructor(
    configuration: Configuration,
    loadConfig: typeof loadConfiguration = loadConfiguration,
  ) {
    this.configuration = configuration;
    this.settings = loadConfig(configuration);
    this.prefix = this.settings.adoNpmAuthFeedPrefix ?? "";
  }

  getHeader(current: string | undefined, registry: string, ident?: Ident) {
    if (this.settings.adoNpmAuthMode === "aad") {
      if (current) return current;
      const feed = this.getAadFeed(registry, ident);
      if (!feed || this.hasExplicitAuth(registry, ident)) return current;
      for (const [marker, existing] of this.markers)
        if (existing === feed) return marker;
      const marker = `AdoNpmAuth ${randomUUID()}`;
      this.markers.set(marker, feed);
      return marker;
    }
    const token = this.getToken(registry, ident);
    return token === undefined
      ? current
      : Promise.resolve(token).then((value) => `Bearer ${value}`);
  }

  wrapRequest(
    executor: () => Promise<httpUtils.Response>,
    info: WrapNetworkRequestInfo,
  ) {
    const marker = info.headers?.authorization;
    const feed = marker && this.markers.get(marker);
    return feed && marker
      ? () =>
          fetchWithAad(executor, info, feed, marker, () =>
            this.acquireAad(feed),
          )
      : executor;
  }

  private hasExplicitAuth(registry: string, ident?: Ident) {
    const auth = this.getAuthConfiguration(registry, ident, true);
    return Boolean(auth.get("npmAuthToken") || auth.get("npmAuthIdent"));
  }

  private getAadFeed(registry: string, ident?: Ident) {
    const configured =
      (ident?.scope &&
        getConfigString(
          this.getScopeConfiguration(ident.scope) ?? undefined,
          "npmRegistryServer",
        )) ||
      getConfigString(this.configuration, "npmRegistryServer");
    const feed = matchFeed(registry, this.prefix);
    return feed && configured && feed === matchFeed(configured, this.prefix)
      ? feed
      : undefined;
  }

  private async acquireAad(feed: string): Promise<string> {
    let entry = this.aad.get(feed);
    if (!entry) {
      entry = { attempts: 0 };
      this.aad.set(feed, entry);
    }
    if (entry.credential && entry.credential.expiresAt > Date.now() + 300_000)
      return entry.credential.token;
    if (entry.pending) return entry.pending;
    if (entry.error && Date.now() < (entry.retryAt ?? Infinity))
      throw entry.error;
    const state = entry;
    if (os.platform() === "linux" && !isWsl())
      throw new Error(
        "Generated AAD credentials are not supported on native Linux; use a configured Yarn credential",
      );
    const tool = this.settings.adoNpmAuthToolPath || findAzureAuthPath();
    if (!tool)
      throw new Error(
        "Install azureauth and configure adoNpmAuthToolPath; AAD mode never downloads it from npm",
      );
    state.pending = getAdoAadCredential(
      {
        tenant: this.settings.adoNpmAuthTenantId ?? "",
        client: this.settings.adoNpmAuthClientId,
        domain: this.settings.adoNpmAuthDomain,
        username: this.settings.adoNpmAuthUsername,
      },
      tool,
    )
      .then((credential) => {
        state.credential = credential;
        state.attempts = 0;
        state.error = undefined;
        process.stderr.write(`Authenticated to ${feed} (via AAD)\n`);
        return credential.token;
      })
      .catch((error: Error) => {
        state.error = error;
        state.retryAt =
          error instanceof AzureAuthDeniedError || ++state.attempts >= 2
            ? Infinity
            : Date.now() + 5000;
        throw error;
      })
      .finally(() => {
        state.pending = undefined;
      });
    return state.pending;
  }

  /**
   * Will return the token for the given registry, either from cache or by fetching a new one. If it is in
   * the cache already, it will return it directly. Otherwise it will return a promise that resolves to the token
   * @param registry the registry/feed that we need to authenticate against
   */
  getToken(
    registry: string,
    ident?: Ident,
  ): string | Promise<string> | undefined {
    if (this.settings.adoNpmAuthMode === "aad") {
      const feed = this.getAadFeed(registry, ident);
      if (!feed) return undefined;
      if (this.hasExplicitAuth(registry, ident))
        return getConfigString(
          this.getAuthConfiguration(registry, ident, true),
          "npmAuthToken",
        );
      return this.acquireAad(feed);
    }
    if (!this.prefix || registry.startsWith(this.prefix)) {
      return (this.cache[registry] ??= this.fetchToken(registry, ident));
    }
    return undefined;
  }

  /**
   * Do the work to fetch a token for the given registry. This will attempt to get it from yarnrc/env first,
   * and if not found, will use the ADO CLI to get a new token.
   *
   * @param registry registry to authenticate to
   * @param ident optional ident, used for configuration lookups (yarn pass through)
   * @returns a promise that resolves to a string
   */
  private async fetchToken(registry: string, ident?: Ident): Promise<string> {
    const configuration = this.configuration;
    let token: string | null = null;

    await StreamReport.start(
      { configuration, stdout: process.stdout },
      async (report) => {
        const prettyRegistry = formatUtils.pretty(
          configuration,
          registry,
          formatUtils.Type.URL,
        );
        // first see if a token is set via .yarnrc, either hardcoded or via environment variable
        const authConfig = this.getAuthConfiguration(registry, ident);
        const tokenFromYarnrc = getConfigString(authConfig, "npmAuthToken");
        if (tokenFromYarnrc) {
          token = tokenFromYarnrc;
          this.cache[registry] = tokenFromYarnrc;
          report.reportInfo(
            null,
            `Authenticated to: ${prettyRegistry} (via configuration)`,
          );
          return;
        }

        const organization = getOrganizationFromFeedUrl(registry);
        if (!organization) {
          throw new Error(
            `Could not determine organization from registry URL: ${registry}`,
          );
        }

        const pat = await generateNpmrcPat(
          organization,
          registry,
          false,
          this.settings.adoNpmAuthToolPath || findAzureAuthPath(),
          {
            tenant: this.settings.adoNpmAuthTenantId,
            domain: this.settings.adoNpmAuthDomain,
          },
        );
        token = pat;
        this.cache[registry] = pat;
        report.reportInfo(
          null,
          `Authenticated to: ${prettyRegistry} (via ADO CLI)`,
        );
      },
    );

    if (token == null) {
      throw new Error(`Failed to authenticate to: ${registry}`);
    }
    return token;
  }

  /**
   * Get the authentication configuration for the given registry and ident. This code was
   * taken from Yarn's npm plugin to match their logic. Importing that package directly results in
   * a massive bundle, so extracted just this logic.
   */
  private getAuthConfiguration(
    registry: string,
    ident?: Ident,
    includeIdent = false,
  ): MapLike {
    const scopeConfiguration = ident && this.getScopeConfiguration(ident.scope);

    if (
      scopeConfiguration?.get(`npmAuthToken`) ||
      (includeIdent && scopeConfiguration?.get("npmAuthIdent"))
    ) {
      return scopeConfiguration;
    }

    const registryConfiguration = this.getRegistryConfiguration(registry);

    return registryConfiguration ?? this.configuration;
  }

  /**
   * Return the auth configuration for the given scope if one has been set
   * @param scope package scope to use for lookups
   */
  private getScopeConfiguration(scope: string | null): MapLike | null {
    if (scope != null) {
      const scopeConfigurations = getConfigMap(this.configuration, `npmScopes`);
      const scopeConfiguration = getConfigMap(scopeConfigurations, scope);
      if (scopeConfiguration) {
        return scopeConfiguration;
      }
    }
    return null;
  }

  /**
   * Return the auth configuration for the given registry if one has been set
   * @param registry registry to get configuration for
   */
  private getRegistryConfiguration(registry: string): MapLike | null {
    // get the npmRegistries configuration map
    const registryConfigurations = getConfigMap(
      this.configuration,
      `npmRegistries`,
    );
    // normalize the registry url for lookups, same as yarn does internally
    const normalizedRegistry = registry.replace(/\/$/, ``);

    // first try to get an exact match
    const exactEntry = getConfigMap(registryConfigurations, normalizedRegistry);
    if (typeof exactEntry !== `undefined`) {
      return exactEntry;
    }

    // then try without protocol
    const noProtocolEntry = getConfigMap(
      registryConfigurations,
      normalizedRegistry.replace(/^[a-z]+:/, ``),
    );

    return noProtocolEntry ?? null;
  }
}

function findAzureAuthPath(): string | undefined {
  const isWin = os.platform() === "win32";
  const execName = isWin || isWsl() ? "azureauth.exe" : "azureauth";
  const cmd = isWin ? "where" : "which";

  try {
    const result = spawnSync(cmd, [execName], { encoding: "utf-8" });
    if (result.status === 0 && result.stdout) {
      const line = result.stdout.split(/\r?\n/).find(Boolean);
      return line ? line.trim() : undefined;
    }
  } catch {
    // Ignore errors, fall through to undefined
  }

  return undefined;
}
