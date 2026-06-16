import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["**/*.test.ts"],
    reporters: ["verbose"],
    testTimeout: 15_000,
  },
});
