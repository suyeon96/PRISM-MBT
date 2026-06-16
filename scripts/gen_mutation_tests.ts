/**
 * Per-baseline mutation test 파일 자동 생성.
 *
 *   $ npx tsx scripts/gen_mutation_tests.ts
 *
 * 각 baseline 의 best run 의 paths 를 → canonical adapter 로 정렬 →
 * clean SUT 에서 PASS 하는 path 만 keep → vitest test 파일로 dump.
 *
 * 그 다음 별도 stryker config 4개로 baseline 별 mutation score 측정.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { initial, reduce, POLICY, type SUTEvent, type SUTState } from "../experiments/domains/password-reset/sut_clean.ts";
import { canonEvent, canonState } from "../experiments/evaluation/canonical.ts";

interface CanonicalPath { id: string; events: string[]; expected: string }

function adapt(state: SUTState, evType: string, now: number): { sutEvent: SUTEvent; advanceMs: number } | null {
  switch (canonEvent(evType)) {
    case "REQUEST_RESET":
      return { sutEvent: { type: "REQUEST_RESET", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_VALID":
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_INVALID":
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "invalid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_EXPIRED": {
      const issued = state.tokenIssuedAt ?? now;
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: issued + POLICY.TOKEN_TTL_MS + 1 }, advanceMs: POLICY.TOKEN_TTL_MS + 2 };
    }
    case "SUBMIT_PASSWORD_VALID":
      return { sutEvent: { type: "SUBMIT_PASSWORD", password: "Password1", now }, advanceMs: 1000 };
    case "SUBMIT_PASSWORD_INVALID":
      return { sutEvent: { type: "SUBMIT_PASSWORD", password: "password1", now }, advanceMs: 1000 };
    case "LOCK_TIMEOUT": {
      const until = state.lockUntil ?? now;
      return { sutEvent: { type: "TICK", now: until + 1 }, advanceMs: POLICY.LOCK_MS + 2 };
    }
    default:
      return null;
  }
}

/** Path 를 clean SUT 에 실행 → final status. */
function runOnCleanSUT(path: CanonicalPath): string {
  let state = initial();
  let now = 1_700_000_000_000;
  for (const ev of path.events) {
    const a = adapt(state, ev, now);
    if (!a) continue;
    state = reduce(state, a.sutEvent);
    now += a.advanceMs;
  }
  return state.status;
}

function filterPassingPaths(paths: CanonicalPath[]): CanonicalPath[] {
  const out: CanonicalPath[] = [];
  for (const p of paths) {
    const actual = runOnCleanSUT(p);
    const expected = canonState(p.expected);
    if (actual === expected) out.push({ ...p, expected });
  }
  return out;
}

function loadB2APaths(model: string, runIdx: number): CanonicalPath[] {
  const f = join("results", "raw", model, "b3", `run_${runIdx}.json`);
  if (!existsSync(f)) return [];
  const d = JSON.parse(readFileSync(f, "utf-8"));
  return (d.plan.paths as Array<{ id: string; events: string[]; expected_final_state: string }>).map((p) => ({
    id: p.id, events: p.events, expected: p.expected_final_state,
  }));
}

function loadB3aPaths(model: string, runIdx: number): CanonicalPath[] {
  const f = join("results", "raw_5way", model, "b3a", `run_${runIdx}.json`);
  if (!existsSync(f)) return [];
  const d = JSON.parse(readFileSync(f, "utf-8"));
  return (d.output.test_paths as Array<{ id: string; events: string[]; expected_final_state: string }>).map((p) => ({
    id: p.id, events: p.events, expected: p.expected_final_state,
  }));
}

function pickBestRun(loader: (m: string, n: number) => CanonicalPath[], model: string): { runIdx: number; paths: CanonicalPath[]; passing: CanonicalPath[] } | null {
  let best: { runIdx: number; paths: CanonicalPath[]; passing: CanonicalPath[] } | null = null;
  for (let n = 1; n <= 5; n++) {
    const paths = loader(model, n);
    if (paths.length === 0) continue;
    const passing = filterPassingPaths(paths);
    if (!best || passing.length > best.passing.length) {
      best = { runIdx: n, paths, passing };
    }
  }
  return best;
}

function generateTestFile(baseline: string, model: string, runIdx: number, paths: CanonicalPath[]): string {
  return `/**
 * Auto-generated mutation test file. Do not edit.
 * Source: ${baseline} ${model} run ${runIdx} (${paths.length} passing paths).
 */
import { describe, it, expect } from "vitest";
import { initial, reduce, POLICY, type SUTEvent, type SUTState } from "../experiments/domains/password-reset/sut_clean.ts";
import { canonEvent, canonState } from "../experiments/evaluation/canonical.ts";

function adapt(state: SUTState, evType: string, now: number): { sutEvent: SUTEvent; advanceMs: number } | null {
  switch (canonEvent(evType)) {
    case "REQUEST_RESET": return { sutEvent: { type: "REQUEST_RESET", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_VALID": return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_INVALID": return { sutEvent: { type: "SUBMIT_TOKEN", token: "invalid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_EXPIRED": { const issued = state.tokenIssuedAt ?? now; return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: issued + POLICY.TOKEN_TTL_MS + 1 }, advanceMs: POLICY.TOKEN_TTL_MS + 2 }; }
    case "SUBMIT_PASSWORD_VALID": return { sutEvent: { type: "SUBMIT_PASSWORD", password: "Password1", now }, advanceMs: 1000 };
    case "SUBMIT_PASSWORD_INVALID": return { sutEvent: { type: "SUBMIT_PASSWORD", password: "password1", now }, advanceMs: 1000 };
    case "LOCK_TIMEOUT": { const until = state.lockUntil ?? now; return { sutEvent: { type: "TICK", now: until + 1 }, advanceMs: POLICY.LOCK_MS + 2 }; }
    default: return null;
  }
}

const paths = ${JSON.stringify(paths, null, 2)};

describe("Mutation: ${baseline} ${model} run${runIdx} × clean SUT", () => {
  for (const p of paths) {
    it(p.id + ": " + p.events.join(" → "), () => {
      let state = initial();
      let now = 1_700_000_000_000;
      for (const ev of p.events) {
        const a = adapt(state, ev, now);
        if (!a) continue;
        state = reduce(state, a.sutEvent);
        now += a.advanceMs;
      }
      expect(canonState(state.status)).toBe(canonState(p.expected));
    });
  }
});
`;
}

function main() {
  const tasks: Array<{ baseline: string; model: string; loader: (m: string, n: number) => CanonicalPath[] }> = [
    { baseline: "b2a", model: "claude-opus-4-7", loader: loadB2APaths },
    { baseline: "b3a", model: "claude-opus-4-7", loader: loadB3aPaths },
  ];
  for (const t of tasks) {
    const best = pickBestRun(t.loader, t.model);
    if (!best) {
      console.log(`${t.baseline} ${t.model}: no data`);
      continue;
    }
    const file = `tests/mutation_${t.baseline}_${t.model.replace(/[^a-z0-9]/g, "_")}_run${best.runIdx}.test.ts`;
    writeFileSync(file, generateTestFile(t.baseline, t.model, best.runIdx, best.passing));
    console.log(`${t.baseline} ${t.model}: ${best.passing.length}/${best.paths.length} passing → ${file}`);
  }
}

main();
