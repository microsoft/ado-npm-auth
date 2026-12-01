import { platform } from "node:os";
import {
  type AdoTokenOptions,
  type AdoTokenResponse,
  adoToken,
} from "../azureauth/adoToken.js";

/**
 * Generates a valid ADO PAT, scoped for vso.packaging in the given ado organization, 30 minute timeout
 * @returns { string } a valid ADO PAT
 */
export const generateNpmrcToken = async (
  tokenConfig: AdoTokenOptions,
  azureAuthLocation?: string,
): Promise<string> => {
  switch (platform()) {
    case "win32":
    case "darwin": {
      const response = await adoToken(
        {
          ...tokenConfig,
          output: "json",
        },
        azureAuthLocation,
      );
      return (response as AdoTokenResponse).token;
    }
    default:
      throw new Error(
        `Platform ${platform()} is not supported for ADO authentication with Token`,
      );
  }
};
