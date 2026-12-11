import { aadToken, type AadTokenResponse } from "./aadToken.js";
import { AzureAuthDeniedError } from "./execAzureAuth.js";

const guid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export type AadCredential = { token: string; expiresAt: number };
export type AdoAadOptions = {
  tenant: string;
  client?: string;
  domain?: string;
  username?: string;
};

/** Acquire an Azure DevOps access token without npm bootstrapping or PAT fallback. */
export async function getAdoAadCredential(
  options: AdoAadOptions,
  executable: string,
): Promise<AadCredential> {
  const {
    tenant,
    client = "872cd9fa-d31f-45e0-9eab-6e460a02d1f1",
    domain,
    username,
  } = options;
  if (!guid.test(tenant) || !guid.test(client)) {
    throw new Error(
      "AAD authentication requires a tenant GUID and a valid public client GUID",
    );
  }
  if (!executable)
    throw new Error(
      "AAD authentication requires an installed azureauth executable",
    );
  const result = (await aadToken(
    {
      tenant,
      client,
      domain,
      resource: "499b84ac-1321-427f-aa17-267ca6975798",
      output: "json",
    },
    executable,
  )) as AadTokenResponse;
  if (username && result?.user?.toLowerCase() !== username.toLowerCase()) {
    throw new AzureAuthDeniedError(
      "AzureAuth selected a different account than adoNpmAuthUsername; select the configured account before retrying",
    );
  }
  const expiresAt = Number(result?.expiration_date) * 1000;
  if (
    !result ||
    typeof result.token !== "string" ||
    !result.token.trim() ||
    !/^\d+$/.test(result.expiration_date) ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    throw new Error("AzureAuth returned an invalid or expired AAD credential");
  }
  return { token: result.token, expiresAt };
}
