import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 10_000,
    // The Meshtastic library logs every packet; keep test output readable.
    onConsoleLog: (log) => (log.includes("iMeshDevice") || log.startsWith("[radio]") ? false : undefined),
  },
});
