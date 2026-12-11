import { type Configuration, type Plugin, SettingsType } from "@yarnpkg/core";
import { getConfigString } from "./utils.ts";

export type AuthPluginConfigurationValueMap = {
  adoNpmAuthToolPath?: string;
  adoNpmAuthFeedPrefix: string;
  adoNpmAuthMode: "pat" | "aad";
  adoNpmAuthTenantId?: string;
  adoNpmAuthClientId?: string;
  adoNpmAuthDomain?: string;
  adoNpmAuthUsername?: string;
};

export function getConfiguration() {
  return {
    adoNpmAuthToolPath: {
      description: `The path to the ADO authentication tool`,
      type: SettingsType.STRING,
      default: null,
    },
    adoNpmAuthFeedPrefix: {
      description: `The prefix to use for ADO NPM feed URLs`,
      type: SettingsType.STRING,
      default: `https://pkgs.dev.azure.com/`,
    },
    adoNpmAuthMode: {
      description: "Credential to acquire for Azure Artifacts",
      type: SettingsType.STRING,
      values: ["pat", "aad"],
      default: "pat",
    },
    adoNpmAuthTenantId: {
      description: "Microsoft Entra tenant ID (required for generated AAD)",
      type: SettingsType.STRING,
      default: null,
    },
    adoNpmAuthClientId: {
      description: "Optional public client ID for AAD",
      type: SettingsType.STRING,
      default: null,
    },
    adoNpmAuthDomain: {
      description: "Preferred domain for AzureAuth account selection",
      type: SettingsType.STRING,
      default: null,
    },
    adoNpmAuthUsername: {
      description:
        "Require AzureAuth to return this username for generated AAD credentials",
      type: SettingsType.STRING,
      default: null,
    },
  } as Plugin["configuration"];
}

export function loadConfiguration(
  configuration: Configuration,
): AuthPluginConfigurationValueMap {
  const mode = getConfigString(configuration, "adoNpmAuthMode", true);
  if (mode !== "pat" && mode !== "aad")
    throw new Error("adoNpmAuthMode must be pat or aad");
  return {
    adoNpmAuthMode: mode,
    adoNpmAuthTenantId: getConfigString(configuration, "adoNpmAuthTenantId"),
    adoNpmAuthClientId: getConfigString(configuration, "adoNpmAuthClientId"),
    adoNpmAuthDomain: getConfigString(configuration, "adoNpmAuthDomain"),
    adoNpmAuthUsername: getConfigString(configuration, "adoNpmAuthUsername"),
    adoNpmAuthToolPath: getConfigString(configuration, "adoNpmAuthToolPath"),
    adoNpmAuthFeedPrefix: getConfigString(
      configuration,
      "adoNpmAuthFeedPrefix",
      true,
    ),
  };
}
