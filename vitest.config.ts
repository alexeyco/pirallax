import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

// Tests must never write into the developer's real Pi agent dir, so they get a throwaway HOME.
const testHome = mkdtempSync(join(tmpdir(), "pirallax-test-home-"));
process.on("exit", () => rmSync(testHome, { recursive: true, force: true }));

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    env: {
      HOME: testHome,
      // The extension gates on REX_BLOCK; tests set or unset it explicitly per case.
      REX_BLOCK: "",
    },
    include: ["__tests__/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["extensions/**/*.ts", "lib/**/*.ts"],
      exclude: ["__tests__/**", "vitest.config.ts"],
    },
  },
});
