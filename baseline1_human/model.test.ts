import { describe, expect, it } from "vitest";
import { generatePaths } from "./paths.ts";
import { runPathOnSUT } from "./adapter.ts";

describe("Baseline1 — MBT against SUT (결함 탐지 시연)", () => {
  const paths = generatePaths();

  it("@xstate/graph 가 path 를 1개 이상 생성한다", () => {
    expect(paths.length).toBeGreaterThan(0);
  });

  // 각 path 를 SUT 에 흘려보내, 마지막 상태가 모델 예상과 일치하는지 확인.
  // 일치하지 않는 path 는 "결함 후보". 일부는 의도 주입된 BUG 가 트리거된 것.
  for (const p of paths) {
    it(`path ${p.id}: [${p.events.map((e) => e.type).join(" → ")}] → ${p.expectedFinalStateValue}`, () => {
      const { final } = runPathOnSUT(p.events);
      expect(final.status, `path ${p.id} mismatch`).toBe(p.expectedFinalStateValue);
    });
  }
});
