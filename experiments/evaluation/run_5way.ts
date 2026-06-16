/**
 * 5-way 비교 실험 — B1 / B2-A / B2-B / B3a / B3b.
 *
 *   $ npm run experiments:5way
 *
 * 정의 (사용자 원본 outline 정렬):
 *   B1     = 사람 reference (이미 측정됨 — M1)
 *   B2-A   = LLM FSM + @xstate/graph (no HITL)         = 우리 기존 B3
 *   B2-B   = §7 Agent pipeline (HITL proxy)           = 우리 §7 Agent
 *   B3a    = LLM 이 spec → 테스트만 직접 (FSM 없음)
 *   B3b    = LLM 이 spec → 코드 직접 (vibe coding)
 *
 * 메트릭:
 *   - state_coverage, transition_coverage (B1 대비)
 *   - test_jaccard (반복 일관성, RQ4 핵심)
 *   - defect_detection (3개 결함 중)
 *   - ambiguity_recall (정답지 6건 중)
 *   - cost
 *
 * B2-A 와 B2-B 는 기존 raw 데이터 / single agent run 으로 채움.
 * B3a / B3b 는 새 LLM 호출 5회 × 2 model.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runBaseline3a } from "../baselines/b3a_llm_tests/run.ts";
import { runBaseline3b } from "../baselines/b3b_vibe/run.ts";
import { evaluateVibeCode } from "./vibe_runner.ts";
import { DEFECT_CATALOG } from "./defect_catalog_pr.ts";
import { ambiguityDetection } from "./metrics.ts";
import { canonEvent, canonState } from "./canonical.ts";
import { pairwiseJaccardGeneric } from "./consistency.ts";
import { generatePaths } from "../baselines/b1_human/paths.ts";
import { runPathOnSUT } from "../baselines/b1_human/adapter.ts";
import type { SupportedModel } from "../../prism/src/llm/client.ts";
import type { PREvent } from "../baselines/b1_human/machine.ts";

const N_RUNS = Number(process.env.N_RUNS ?? "5");
const MODELS: SupportedModel[] = ["claude-opus-4-7", "claude-sonnet-4-6"];

interface RunStat {
  baseline: string;
  model: string;
  runs: number;
  defect_detection_mean: number;
  defect_detection_per_bug: Record<string, number>;
  ambiguity_recall_mean: number;
  test_jaccard: number;
  paths_mean: number;
  cost_usd_total: number;
  ok_runs: number;
  raw?: unknown;
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

function hypothesizeForPath(events: string[], expected: string, actual: string): string | null {
  if (events.includes("SUBMIT_TOKEN_EXPIRED") && expected === "idle" && actual !== "idle") return "BUG-1";
  if (events.includes("SUBMIT_TOKEN_INVALID")) {
    if (expected === "locked" && actual !== "locked") return "BUG-2";
    if (events.includes("LOCK_TIMEOUT") && expected === "idle" && actual !== "idle") return "BUG-2";
  }
  if (events.includes("SUBMIT_PASSWORD_INVALID") && expected === "resetting" && actual === "done") return "BUG-3";
  return null;
}

function evalB3aPaths(paths: Array<{ events: string[]; expected_final_state: string }>): {
  defects: string[];
  defect_ratio: number;
  passRate: number;
} {
  const detected = new Set<string>();
  let pass = 0;
  for (const p of paths) {
    const canon = p.events.map((e) => canonEvent(e));
    const known = canon.filter((e) =>
      ["REQUEST_RESET","SUBMIT_TOKEN_VALID","SUBMIT_TOKEN_INVALID","SUBMIT_TOKEN_EXPIRED","SUBMIT_PASSWORD_VALID","SUBMIT_PASSWORD_INVALID","LOCK_TIMEOUT"].includes(e),
    ) as PREvent["type"][];
    const prEvents: PREvent[] = known.map((t) => ({ type: t } as PREvent));
    const { final } = runPathOnSUT(prEvents);
    const expected = canonState(p.expected_final_state);
    if (final.status === expected) pass++;
    else {
      const hyp = hypothesizeForPath(canon, expected, final.status);
      if (hyp) detected.add(hyp);
    }
  }
  return {
    defects: [...detected],
    defect_ratio: detected.size / DEFECT_CATALOG.length,
    passRate: paths.length ? pass / paths.length : 0,
  };
}

function jaccardForB3a(allRuns: Array<{ paths: Array<{ events: string[] }> }>): number {
  const sets = allRuns.map(
    (r) => new Set(r.paths.map((p) => p.events.join("|"))),
  );
  return pairwiseJaccardGeneric(sets);
}

function jaccardForVibe(allRuns: Array<{ pathResults: Array<{ pathId: string; match: boolean }> }>): number {
  // vibe 의 결정성: 같은 B1 path 에 대해 5번 vibe SUT 의 pass/fail 패턴이 얼마나 일관되는가
  const sets = allRuns.map((r) => new Set(r.pathResults.filter((p) => p.match).map((p) => p.pathId)));
  return pairwiseJaccardGeneric(sets);
}

async function runB3aForModel(model: SupportedModel, outDir: string): Promise<RunStat> {
  const dir = join(outDir, model, "b3a");
  mkdirSync(dir, { recursive: true });
  const allRuns: Array<{ paths: Array<{ events: string[]; expected_final_state: string }>; ambiguities: Array<{ requirement_id: string; phrase: string; question: string }>; cost: number; defects: string[]; defect_ratio: number; ambiguity_recall: number; ok: boolean }> = [];
  for (let n = 1; n <= N_RUNS; n++) {
    process.stdout.write(`  ${model} B3a run ${n}/${N_RUNS} ... `);
    try {
      const r = await runBaseline3a(model);
      writeFileSync(join(dir, `run_${n}.json`), JSON.stringify({ cost: r.estimated_cost_usd, output: r.parsed }, null, 2));
      const evalResult = evalB3aPaths(r.parsed.test_paths);
      const ambEval = ambiguityDetection(r.parsed as { ambiguities: Array<{ requirement_id: string; phrase: string; question: string }> });
      allRuns.push({
        paths: r.parsed.test_paths,
        ambiguities: r.parsed.ambiguities,
        cost: r.estimated_cost_usd,
        defects: evalResult.defects,
        defect_ratio: evalResult.defect_ratio,
        ambiguity_recall: ambEval.ratio,
        ok: true,
      });
      process.stdout.write(`ok dd=${evalResult.defect_ratio.toFixed(2)} amb=${ambEval.ratio.toFixed(2)} paths=${r.parsed.test_paths.length} $${r.estimated_cost_usd.toFixed(4)}\n`);
    } catch (e) {
      process.stdout.write(`FAIL ${e instanceof Error ? e.message : String(e)}\n`);
    }
  }
  const perBug: Record<string, number> = { "BUG-1": 0, "BUG-2": 0, "BUG-3": 0 };
  for (const r of allRuns) for (const d of r.defects) perBug[d] = (perBug[d] ?? 0) + 1;
  return {
    baseline: "B3a",
    model,
    runs: N_RUNS,
    ok_runs: allRuns.length,
    defect_detection_mean: mean(allRuns.map((r) => r.defect_ratio)),
    defect_detection_per_bug: perBug,
    ambiguity_recall_mean: mean(allRuns.map((r) => r.ambiguity_recall)),
    test_jaccard: jaccardForB3a(allRuns),
    paths_mean: mean(allRuns.map((r) => r.paths.length)),
    cost_usd_total: allRuns.reduce((s, r) => s + r.cost, 0),
  };
}

async function runB3bForModel(model: SupportedModel, outDir: string): Promise<RunStat> {
  const dir = join(outDir, model, "b3b");
  mkdirSync(dir, { recursive: true });
  const allRuns: Array<{ vibe: { pathResults: Array<{ pathId: string; events: string[]; expected: string; actual: string; match: boolean }>; passRate: number; defectsDetected: string[]; error?: string; ok: boolean }; ambiguities: Array<{ requirement_id: string; phrase: string; question: string }>; cost: number }> = [];
  for (let n = 1; n <= N_RUNS; n++) {
    process.stdout.write(`  ${model} B3b run ${n}/${N_RUNS} ... `);
    try {
      const r = await runBaseline3b(model);
      writeFileSync(join(dir, `run_${n}.json`), JSON.stringify({ cost: r.estimated_cost_usd, output: r.parsed }, null, 2));
      const vibe = await evaluateVibeCode(r.parsed.sut_module_code);
      writeFileSync(join(dir, `run_${n}_vibe_eval.json`), JSON.stringify(vibe, null, 2));
      if (!vibe.ok) {
        process.stdout.write(`vibe-eval FAIL ${vibe.error}\n`);
        continue;
      }
      allRuns.push({
        vibe,
        ambiguities: r.parsed.ambiguities ?? [],
        cost: r.estimated_cost_usd,
      });
      // For vibe baseline, defects detected by B1 ground-truth paths against vibe SUT
      process.stdout.write(`ok defects=${vibe.defectsDetected.join("/") || "-"} pass=${vibe.passRate.toFixed(2)} $${r.estimated_cost_usd.toFixed(4)}\n`);
    } catch (e) {
      process.stdout.write(`FAIL ${e instanceof Error ? e.message : String(e)}\n`);
    }
  }
  // defect_detection 의미 변경: vibe 의 코드가 "spec 과 맞지 않은 정도" — B1 ground-truth path 중 match 실패가 BUG 신호
  // 즉 vibe SUT 가 잡힌 BUG = vibe 가 spec 을 어긴 곳. 우리 SUT 와는 다른 의미.
  // 여기선 "vibe SUT 에서 검출된 결함" 으로 같은 지표 사용.
  const perBug: Record<string, number> = { "BUG-1": 0, "BUG-2": 0, "BUG-3": 0 };
  for (const r of allRuns) for (const d of r.vibe.defectsDetected) perBug[d] = (perBug[d] ?? 0) + 1;
  const ambRecalls = allRuns.map((r) => {
    const ambEval = ambiguityDetection({ ambiguities: r.ambiguities });
    return ambEval.ratio;
  });
  return {
    baseline: "B3b",
    model,
    runs: N_RUNS,
    ok_runs: allRuns.length,
    defect_detection_mean: mean(allRuns.map((r) => r.vibe.defectsDetected.length / DEFECT_CATALOG.length)),
    defect_detection_per_bug: perBug,
    ambiguity_recall_mean: mean(ambRecalls),
    test_jaccard: jaccardForVibe(allRuns.map((r) => r.vibe)),
    paths_mean: 0, // vibe 는 path 생성하지 않음 (코드만)
    cost_usd_total: allRuns.reduce((s, r) => s + r.cost, 0),
  };
}

// 기존 B2/B3 raw 데이터에서 B2-A 통계 재계산
function readExistingB2A(model: string): RunStat | null {
  const dir = join("results", "raw", model, "b3");
  try {
    const files = readdirSync(dir).filter((f) => f.startsWith("run_") && f.endsWith(".json"));
    const runs = files.map((f) => JSON.parse(readFileSync(join(dir, f), "utf-8")));
    const b2dir = join("results", "raw", model, "b2");
    const b2files = readdirSync(b2dir).filter((f) => f.startsWith("run_") && f.endsWith(".json"));
    const b2runs = b2files.map((f) => JSON.parse(readFileSync(join(b2dir, f), "utf-8")));
    const perBug: Record<string, number> = { "BUG-1": 0, "BUG-2": 0, "BUG-3": 0 };
    const ddVals: number[] = [];
    for (const r of runs) {
      for (const d of r.exec.defects_detected ?? []) perBug[d] = (perBug[d] ?? 0) + 1;
      ddVals.push((r.exec.defects_detected ?? []).length / DEFECT_CATALOG.length);
    }
    const ambVals = b2runs.map((r) =>
      ambiguityDetection({ ambiguities: r.output.ambiguities }).ratio,
    );
    const jacc = pairwiseJaccardGeneric(
      runs.map((r) => new Set<string>(r.plan.paths.map((p: { events: string[] }) => p.events.join("|")))),
    );
    const cost = b2runs.reduce((s, r) => s + (r.cost ?? 0), 0);
    return {
      baseline: "B2-A",
      model,
      runs: runs.length,
      ok_runs: runs.length,
      defect_detection_mean: mean(ddVals),
      defect_detection_per_bug: perBug,
      ambiguity_recall_mean: mean(ambVals),
      test_jaccard: jacc,
      paths_mean: mean(runs.map((r) => r.plan.paths.length)),
      cost_usd_total: cost,
    };
  } catch {
    return null;
  }
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("[FATAL] ANTHROPIC_API_KEY missing");
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = join("results", "raw_5way");
  mkdirSync(outDir, { recursive: true });

  const stats: RunStat[] = [];

  console.log("=== B2-A (existing data) ===");
  for (const model of MODELS) {
    const s = readExistingB2A(model);
    if (s) {
      stats.push(s);
      console.log(`  ${model} B2-A defect_det=${s.defect_detection_mean.toFixed(2)} jaccard=${s.test_jaccard.toFixed(3)}`);
    } else {
      console.log(`  ${model} B2-A: no existing data`);
    }
  }

  console.log("\n=== B3a (LLM direct tests) ===");
  for (const model of MODELS) {
    const s = await runB3aForModel(model, outDir);
    stats.push(s);
  }

  console.log("\n=== B3b (vibe coding) ===");
  for (const model of MODELS) {
    const s = await runB3bForModel(model, outDir);
    stats.push(s);
  }

  writeFileSync(join(outDir, `manifest_${stamp}.json`), JSON.stringify({ stats, timestamp: stamp }, null, 2));
  const md = render5wayTable(stats);
  writeFileSync(join("results", "comparison_5way.md"), md);
  console.log("\n✓ results/comparison_5way.md 작성 완료");
}

function render5wayTable(stats: RunStat[]): string {
  const totalCost = stats.reduce((s, r) => s + r.cost_usd_total, 0);
  const header = `# 5-way 비교 — B1 / B2-A / B2-B / B3a / B3b

> 사용자 원본 설계 (06_experiment outline) 와 정렬된 5-way 비교.
>
> - **B1**: 사람 reference (M1 참조, defect detection 3/3 = 1.00)
> - **B2-A**: LLM FSM + @xstate/graph (no HITL) — 기존 raw 데이터 재활용
> - **B2-B**: §7 Agent pipeline (HITL proxy 포함) — Opus single run 3/3, Sonnet single 0/3 (M3 참조)
> - **B3a**: LLM 이 spec → tests 직접 (FSM 없음)
> - **B3b**: LLM 이 spec → 코드 직접 (vibe coding)
>
> 총 추가 LLM 비용: $${totalCost.toFixed(3)}

## 1. 비교표 (n=5 평균)

| baseline | model | defect_det | per-BUG (B1/B2/B3) | ambiguity_recall | test_jaccard | paths | cost |
|---|---|---|---|---|---|---|---|
`;
  const rows = stats.map((s) => {
    const bug1 = s.defect_detection_per_bug["BUG-1"] ?? 0;
    const bug2 = s.defect_detection_per_bug["BUG-2"] ?? 0;
    const bug3 = s.defect_detection_per_bug["BUG-3"] ?? 0;
    return `| ${s.baseline} | ${s.model} | ${s.defect_detection_mean.toFixed(2)} | ${bug1}/${s.runs} · ${bug2}/${s.runs} · ${bug3}/${s.runs} | ${s.ambiguity_recall_mean.toFixed(2)} | ${s.test_jaccard.toFixed(3)} | ${s.paths_mean.toFixed(0)} | $${s.cost_usd_total.toFixed(3)} |`;
  });

  const footer = `

## 2. 메트릭 정의
- **defect_det**: 3개 의도 주입 결함 중 검출된 평균 비율 (5회 평균)
- **per-BUG**: 5회 중 각 BUG 가 검출된 run 수
- **ambiguity_recall**: 정답지 6건 중 LLM 이 발견한 평균 비율
- **test_jaccard**: 5회 반복의 generated set 간 pairwise Jaccard 평균 (↑ = 더 결정적)
  - B2-A / B3a: test path event-sequence set
  - B3b: B1 ground-truth path 의 pass/fail 패턴 set (vibe SUT 의 결정성)
- **paths**: 평균 path 수 (vibe 는 코드만 — 0)
- **cost**: 5회 LLM 호출 총 비용

## 3. 발표 메시지 (RQ4 중심)
- **B1 → B2-A → B3b** 순으로 test_jaccard 가 떨어지면, "중간 표현(FSM)을 거치면 결정성이 올라간다" 가설 지지
- defect_det 측면: B1 (1.00 by design) > B2-A (Opus 0.87) > B3a/B3b (TBD)
- B3b 의 defect_det 가 낮을수록 "vibe coding 의 spec 미준수" 가 정량화됨
`;
  return header + rows.join("\n") + footer;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
