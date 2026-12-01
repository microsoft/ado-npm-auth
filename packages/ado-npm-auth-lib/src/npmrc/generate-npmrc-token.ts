import { platform } from "node:os";
import {
  type AadTokenOptions,
  type AadTokenResponse,
  aadToken,
} from "../azureauth/aadToken.js";

/**
 * Generates an AAD token for npm authentication using the given configuration.
 * @returns a valid AAD token
 */
export const generateNpmrcToken = async (
  tokenConfig: AadTokenOptions,
  azureAuthLocation?: string,
): Promise<string> => {
  switch (platform()) {
    case "win32":
    case "darwin": {
      const response = await aadToken(
        {
          ...tokenConfig,
          output: "json",
        },
        azureAuthLocation,
      );
      return (response as AadTokenResponse).token;
    }
    default:
      throw new Error(
        `Platform ${platform()} is not supported for ADO authentication with Token`,
      );
  }
};
