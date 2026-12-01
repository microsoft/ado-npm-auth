/**
 * Create a base64 encoded string from a string
 */
export function toBase64(input: string | undefined): string {
  return Buffer.from(input || "").toString("base64");
}

/**
 * Decode a base64 encoded string
 */
export const fromBase64 = (base64string: string) =>
  Buffer.from(base64string, "base64").toString("utf8");
