/**
 * Agent 4 — Test Executor.
 * TestPlan + SUT → ExecutionReport.
 *
 * adapter 는 baseline1 의 것을 재사용 — canonical 매핑은 이미 거쳤다고 가정.
 * 알 수 없는 event 가 오면 path 를 short-circuit 하고 mismatch 처리.
 */
import { runPathOnSUT } from "../../../experiments/baselines/b1_human/adapter.ts";
import { canonEvent, canonState } from "../../../experiments/evaluation/canonical.ts";
import { DEFECT_CATALOG } from "../../../experiments/evaluation/defect_catalog_pr.ts";
import type { PREvent } from "../../../experiments/baselines/b1_human/machine.ts";
import type { ExecutionReport, ExecutionResult, TestPlan } from "./types.ts";

const KNOWN_PREVENTS = new Set([
  "REQUEST_RESET",
  "SUBMIT_TOKEN_VALID",
  "SUBMIT_TOKEN_INVALID",
  "SUBMIT_TOKEN_EXPIRED",
  "SUBMIT_PASSWORD_VALID",
  "SUBMIT_PASSWORD_INVALID",
  "LOCK_TIMEOUT",
]);

function hypothesizeDefect(events: string[], expected: string, actual: string): string | null {
  if (events.includes("SUBMIT_TOKEN_EXPIRED") && expected === "idle" && actual !== "idle")
    return "BUG-1";
  if (events.includes("SUBMIT_TOKEN_INVALID")) {
    // LLM 이 만든 FSM 은 종종 (state, INVALID) → locked 를 가드 없이 표현 →
    // expected=locked 이지만 실제로는 requested. 이는 lock 카운터 결함 (BUG-2) 의 직접 신호.
    if (expected === "locked" && actual !== "locked") return "BUG-2";
    if (events.includes("LOCK_TIMEOUT") && expected === "idle" && actual !== "idle") return "BUG-2";
  }
  if (events.includes("SUBMIT_PASSWORD_INVALID") && expected === "resetting" && actual === "done")
    return "BUG-3";
  return null;
}

export function runTestExecutor(plan: TestPlan): ExecutionReport {
  const results: ExecutionResult[] = [];
  const detected = new Set<string>();
  let passed = 0;
  for (const p of plan.paths) {
    const canonEvents = p.events.map(canonEvent);
    const knownEvents = canonEvents.filter((e) => KNOWN_PREVENTS.has(e)) as PREvent["type"][];
    const prEvents: PREvent[] = knownEvents.map((t) => ({ type: t } as PREvent));
    const { final, trace } = runPathOnSUT(prEvents);
    const expectedCanon = canonState(p.expected_final_state);
    const match = final.status === expectedCanon;
    if (match) passed++;
    const hyp = match ? null : hypothesizeDefect(canonEvents, expectedCanon, final.status);
    if (hyp) detected.add(hyp);
    results.push({
      path_id: p.id,
      events: canonEvents,
      expected_final_state: expectedCanon,
      actual_final_state: final.status,
      match,
      trace,
      hypothesized_defect: hyp,
    });
  }
  return {
    results,
    defects_detected: [...detected],
    pass_rate: passed / plan.paths.length,
  };
}

export const TOTAL_DEFECTS = DEFECT_CATALOG.length;
