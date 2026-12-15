import { defineConfig } from "vitest/config";

// Tests run in Node with a mocked fetch, so they never reach the network.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
