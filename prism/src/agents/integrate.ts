/**
 * Agent 3 — MBT/Test Path Generator.
 * FSMCandidate → TestPlan.  (LLM 사용 안 함 — XState 도구 기반 transition coverage)
 *
 * 알고리즘:
 *   1) LLM 이 만든 JSON FSM 을 XState `createMachine` config 으로 변환.
 *   2) `@xstate/graph` 의 `getShortestPaths` + `getSimplePaths` 로 path enumeration.
 *   3) 가드 없는 동일 (from, event) 의 다중 target (e.g. requested→INVALID→{requested, locked})
 *      은 XState array branch 로 표현 → simple paths 가 모든 target 을 cover.
 *   4) §6 의 "FSM → @xstate/graph 자동 path → SUT" 흐름과 일치.
 */
import { createMachine } from "xstate";
import { getShortestPaths, getSimplePaths } from "@xstate/graph";
import type { FSMCandidate, TestPath, TestPlan, Transition } from "./types.ts";

interface AnyOn {
  [event: string]: string | { target: string } | Array<string | { target: string }>;
}

function fsmToXStateConfig(fsm: FSMCandidate) {
  const states: Record<string, { on?: AnyOn; type?: "final" }> = {};
  for (const s of fsm.states) {
    const on: AnyOn = {};
    const fromT: Transition[] = fsm.transitions.filter((t) => t.from === s);
    // group by event
    const byEvent = new Map<string, string[]>();
    for (const t of fromT) {
      if (!byEvent.has(t.event)) byEvent.set(t.event, []);
      byEvent.get(t.event)!.push(t.to);
    }
    for (const [ev, targets] of byEvent) {
      if (targets.length === 1) on[ev] = { target: targets[0] };
      else on[ev] = targets.map((t) => ({ target: t }));
    }
    const sc: { on?: AnyOn; type?: "final" } = {};
    if (Object.keys(on).length > 0) sc.on = on;
    if (fsm.finals.includes(s)) sc.type = "final";
    states[s] = sc;
  }
  return {
    id: "llmFsm",
    initial: fsm.initial,
    states,
  } as const;
}

export function runMBTGenerator(fsm: FSMCandidate): TestPlan {
  const config = fsmToXStateConfig(fsm);
  const machine = createMachine(config as unknown as Parameters<typeof createMachine>[0]);
  const events = fsm.events.map((e) => ({ type: e }));

  // 1) XState 표준 path enumeration — state coverage 위주
  const shortest = getShortestPaths(machine, { events });
  const simple = getSimplePaths(machine, { events });

  const KNOWN: ReadonlySet<string> = new Set(fsm.events);
  const seen = new Set<string>();
  const paths: TestPath[] = [];
  let i = 0;
  for (const p of [...shortest, ...simple]) {
    const evs = (p.steps as Array<{ event: { type: string } }>)
      .map((s) => s.event.type)
      .filter((t) => KNOWN.has(t));
    if (evs.length === 0) continue;
    const finalState = String((p.state as unknown as { value: unknown }).value);
    const key = evs.join("|") + "::" + finalState;
    if (seen.has(key)) continue;
    seen.add(key);
    paths.push({
      id: `T${++i}`,
      events: evs,
      expected_final_state: finalState,
      rationale: "xstate-graph (shortest/simple)",
    });
  }

  // 2) Transition coverage 보강 — XState 표준은 self-loop / branch 일부를 놓치므로
  //    각 missing transition 에 대해 BFS shortest prefix + transition event 를 path 로 추가.
  const adj = new Map<string, Array<{ event: string; to: string }>>();
  for (const s of fsm.states) adj.set(s, []);
  for (const t of fsm.transitions) {
    adj.get(t.from)?.push({ event: t.event, to: t.to });
  }
  const shortestTo = new Map<string, string[]>();
  shortestTo.set(fsm.initial, []);
  const q: string[] = [fsm.initial];
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const { event, to } of adj.get(cur) ?? []) {
      if (!shortestTo.has(to)) {
        shortestTo.set(to, [...shortestTo.get(cur)!, event]);
        q.push(to);
      }
    }
  }
  const covered = new Set<string>();
  const statesCovered = new Set<string>([fsm.initial]);
  for (const p of paths) {
    let cur = fsm.initial;
    for (const ev of p.events) {
      const candidates = (adj.get(cur) ?? []).filter((x) => x.event === ev);
      if (candidates.length === 0) break;
      // XState simple paths 가 branch 별로 enumerate 했으므로 모든 alternative 표시
      for (const c of candidates) covered.add(`${cur} -- ${ev} --> ${c.to}`);
      cur = candidates[0].to;
      statesCovered.add(cur);
    }
  }
  for (const t of fsm.transitions) {
    const sig = `${t.from} -- ${t.event} --> ${t.to}`;
    if (covered.has(sig)) continue;
    const prefix = shortestTo.get(t.from);
    if (!prefix) continue; // unreachable
    const evs = [...prefix, t.event];
    const key = evs.join("|") + "::" + t.to;
    if (seen.has(key)) continue;
    seen.add(key);
    paths.push({
      id: `T${++i}`,
      events: evs,
      expected_final_state: t.to,
      rationale: `supplementary (covers missing ${sig})`,
    });
    covered.add(sig);
    statesCovered.add(t.to);
  }

  return {
    paths,
    coverage_summary: {
      states_covered: [...statesCovered],
      transitions_covered: [...covered],
      transitions_total: fsm.transitions.length,
      coverage_ratio: covered.size / Math.max(1, fsm.transitions.length),
    },
  };
}
