import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// eslint-disable-next-line no-restricted-exports
export default defineConfig({
  // Keep mock and import paths consistent when Windows drive-letter casing differs.
  root: realpathSync.native(fileURLToPath(new URL(".", import.meta.url))),
});
