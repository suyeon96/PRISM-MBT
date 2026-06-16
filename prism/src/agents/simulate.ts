/**
 * Agent 4 — Simulate (S of PRISM).
 *
 * TestPlan + DomainProfile → ExecutionReport.
 *
 * 도메인 종속 로직 (어댑터, canonical alias, defect signature, catalog) 은
 * 전부 DomainProfile 한 곳에 격리되어 있다 — 이 파일은 도메인-agnostic.
 *
 * 알 수 없는 event 는 silent drop 대신 명시적으로 ExecutionResult.dropped_events
 * 에 기록한다 — vocabulary mismatch 와 defect signal 을 구분하기 위해.
 */
import { canonize } from "../canonical/base.ts";
import { getDomainProfile } from "../domain/registry.ts";
import type { ExecutionReport, ExecutionResult, TestPlan } from "./types.ts";

export interface RunTestExecutorOptions {
  feature: string;
}

export function runTestExecutor(
  plan: TestPlan,
  options: RunTestExecutorOptions,
): ExecutionReport {
  const profile = getDomainProfile(options.feature);
  const results: ExecutionResult[] = [];
  const detected = new Set<string>();
  let passed = 0;

  for (const p of plan.paths) {
    const canonEvents = p.events.map((e) => canonize(e, profile.canonical.events));
    const knownEvents = canonEvents.filter((e) => profile.knownEvents.has(e));
    const droppedEvents = canonEvents.filter((e) => !profile.knownEvents.has(e));

    const { final, trace } = profile.runPathOnSUT(knownEvents);
    const expectedCanon = canonize(p.expected_final_state, profile.canonical.states);
    const match = final.status === expectedCanon;
    if (match) passed++;

    const hyp = match
      ? null
      : profile.hypothesizeDefect(canonEvents, expectedCanon, final.status);
    if (hyp) detected.add(hyp);

    results.push({
      path_id: p.id,
      events: canonEvents,
      expected_final_state: expectedCanon,
      actual_final_state: final.status,
      match,
      trace,
      hypothesized_defect: hyp,
      dropped_events: droppedEvents.length > 0 ? droppedEvents : undefined,
    });
  }

  return {
    results,
    defects_detected: [...detected],
    pass_rate: plan.paths.length === 0 ? 0 : passed / plan.paths.length,
  };
}
