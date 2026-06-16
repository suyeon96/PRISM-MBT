import { defineConfig } from "vitest/config";

// Stryker 전용 vitest 설정 — mutation test 파일만 로드.
export default defineConfig({
  test: {
    include: ["tests/mutation_*.test.ts"],
    reporters: ["default"],
  },
});
