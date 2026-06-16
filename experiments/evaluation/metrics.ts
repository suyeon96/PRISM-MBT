/**
 * § 6 의 6개 지표를 산출.
 * Baseline1 (사람) = ground-truth.
 *   - B2 (LLM FSM 만): 지표 1,2,3,6
 *   - B3 (LLM FSM + paths): 지표 1,2,3,4,5,6
 */
import { passwordResetMachine, normalize as normalizeB1 } from "../baselines/b1_human/machine.ts";
import { runPathOnSUT } from "../baselines/b1_human/adapter.ts";
import type { PREvent } from "../baselines/b1_human/machine.ts";
import { canonEvent, canonState } from "./canonical.ts";
import { DEFECT_CATALOG } from "./defect_catalog_pr.ts";
import type { B2Output, B3Output } from "../../prism/src/llm/schema.ts";
import keysJson from "../domains/password-reset/ambiguity_keys.json" with { type: "json" };

const AMB_KEYS = keysJson.ambiguities;

export interface FSMSig {
  states: Set<string>;
  transitions: Set<string>; // canonicalized "from -- event --> to"
}

/** B1 reference normalized */
export const B1: FSMSig = (() => {
  const n = normalizeB1(passwordResetMachine);
  // ensure same canonicalization is applied (B1 names already canonical, but for symmetry)
  const states = new Set(Array.from(n.states).map(canonState));
  const transitions = new Set<string>();
  for (const t of n.transitions) {
    // t = "from -- event --> to"
    const m = t.match(/^(.+) -- (.+) --> (.+)$/);
    if (!m) continue;
    transitions.add(`${canonState(m[1])} -- ${canonEvent(m[2])} --> ${canonState(m[3])}`);
  }
  return { states, transitions };
})();

export function fsmFromLLM(o: B2Output | B3Output): FSMSig {
  const states = new Set(o.states.map(canonState));
  const transitions = new Set<string>();
  for (const t of o.transitions) {
    transitions.add(`${canonState(t.from)} -- ${canonEvent(t.event)} --> ${canonState(t.to)}`);
  }
  return { states, transitions };
}

// 1. model_completeness
export function modelCompleteness(cand: FSMSig): number {
  const intersection = new Set([...cand.states].filter((s) => B1.states.has(s)));
  return intersection.size / B1.states.size;
}

// 2. transition_omission
export function transitionOmission(cand: FSMSig): number {
  const intersection = new Set([...cand.transitions].filter((t) => B1.transitions.has(t)));
  return 1 - intersection.size / B1.transitions.size;
}

// 3. ambiguity_detection — LLM 의 ambiguity list 가 정답지(AMB_KEYS)를 얼마나 잡았는가
export function ambiguityDetection(o: {
  ambiguities: Array<{ requirement_id?: string; phrase?: string; question?: string }>;
}): {
  ratio: number;
  matched: string[];
  missed: string[];
} {
  const matched: string[] = [];
  for (const k of AMB_KEYS) {
    const hit = o.ambiguities.some((a) => {
      if (a.requirement_id?.toUpperCase() === k.requirement_id) return true;
      const phrase = (a.phrase + " " + a.question).toLowerCase();
      // 키워드 매칭 — 정답지 phrase 의 핵심 단어 1개 이상 포함
      const tokens = k.phrase.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
      return tokens.some((t) => phrase.includes(t));
    });
    if (hit) matched.push(k.id);
  }
  const missed = AMB_KEYS.map((k) => k.id).filter((id) => !matched.includes(id));
  return { ratio: matched.length / AMB_KEYS.length, matched, missed };
}

// 4. test_coverage (B3) — LLM 의 test_paths 가 B1 transitions 를 얼마나 cover 했는가
export function testCoverage(o: B3Output): {
  ratio: number;
  covered: string[];
  uncovered: string[];
} {
  const covered = new Set<string>();
  // each path: simulate on canonicalized B1 machine — simple state machine traversal
  // we don't actually run XState; instead we treat path as sequence and look up which B1 transition matches each step
  for (const path of o.test_paths) {
    let current = "idle";
    for (const ev of path.events) {
      const cev = canonEvent(ev);
      // find a B1 transition (current --cev--> ?)
      let nextState: string | null = null;
      for (const t of B1.transitions) {
        const m = t.match(/^(.+) -- (.+) --> (.+)$/);
        if (!m) continue;
        if (m[1] === current && m[2] === cev) {
          covered.add(t);
          // pick first match (deterministic) — for guarded branches the guard decides; here we approximate
          nextState = m[3];
          break;
        }
      }
      if (nextState === null) break; // path diverges from B1
      current = nextState;
    }
  }
  const all = [...B1.transitions];
  return {
    ratio: covered.size / all.length,
    covered: [...covered],
    uncovered: all.filter((t) => !covered.has(t)),
  };
}

// 5. defect_detection (B3) — LLM 의 test_paths 를 SUT 에 실행 → BUG 탐지
export function defectDetection(o: B3Output): {
  ratio: number;
  detected: string[];
  details: Array<{ pathId: string; mismatch: boolean; hyp: string | null }>;
} {
  const details: Array<{ pathId: string; mismatch: boolean; hyp: string | null }> = [];
  const detected = new Set<string>();
  for (const path of o.test_paths) {
    // canonical event sequence
    const evs = path.events
      .map((e) => canonEvent(e))
      .filter((e) => isKnownPREvent(e)) as PREvent["type"][];
    const prEvents: PREvent[] = evs.map((t) => ({ type: t } as PREvent));
    const { final } = runPathOnSUT(prEvents);
    const expectedCanonical = canonState(path.expected_final_state);
    const mismatch = final.status !== expectedCanonical;
    const hyp = mismatch ? hypothesizeDefect(evs, expectedCanonical, final.status) : null;
    if (hyp) detected.add(hyp);
    details.push({ pathId: path.id, mismatch, hyp });
  }
  return {
    ratio: detected.size / DEFECT_CATALOG.length,
    detected: [...detected],
    details,
  };
}

function isKnownPREvent(e: string): boolean {
  return [
    "REQUEST_RESET",
    "SUBMIT_TOKEN_VALID",
    "SUBMIT_TOKEN_INVALID",
    "SUBMIT_TOKEN_EXPIRED",
    "SUBMIT_PASSWORD_VALID",
    "SUBMIT_PASSWORD_INVALID",
    "LOCK_TIMEOUT",
  ].includes(e);
}

function hypothesizeDefect(events: string[], expected: string, actual: string): string | null {
  if (events.includes("SUBMIT_TOKEN_EXPIRED") && expected === "idle" && actual !== "idle")
    return "BUG-1";
  const invalidCount = events.filter((e) => e === "SUBMIT_TOKEN_INVALID").length;
  if (invalidCount >= 5 && expected === "locked" && actual === "requested") return "BUG-2";
  if (invalidCount >= 5 && events.includes("LOCK_TIMEOUT") && expected !== actual) return "BUG-2";
  if (events.includes("SUBMIT_PASSWORD_INVALID") && expected === "resetting" && actual === "done")
    return "BUG-3";
  return null;
}

// 6. human_correction_effort — B1 과 B* 의 정규화된 FSM 직렬화 거리
//    normalized levenshtein 0..1, 작을수록 사람 수정 적게 필요.
export function humanCorrectionEffort(cand: FSMSig): number {
  const ser = (sig: FSMSig) =>
    [...sig.states].sort().join("|") + "##" + [...sig.transitions].sort().join("|");
  const a = ser(B1);
  const b = ser(cand);
  return levenshtein(a, b) / Math.max(a.length, b.length);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  let curr = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}
