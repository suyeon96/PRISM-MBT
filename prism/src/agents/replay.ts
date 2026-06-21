/**
 * Replay — 저장된 agent_run 디렉토리의 FSM 으로 MBT/Executor/Evidence 만 다시 돌림.
 * canonical alias / hypothesizer 등을 바꾼 후 LLM 호출 없이 ablation 가능.
 *
 *   $ npx tsx agents/replay.ts <agent_run_dir>     # 경로 지정
 *   $ npx tsx agents/replay.ts                      # 가장 최근 run
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runMBTGenerator } from "./integrate.ts";
import { runTestExecutor } from "./simulate.ts";
import { renderTraceability } from "./matrix.ts";
import { SpecAnalysisZ, FSMCandidateZ } from "./types.ts";
import "../../../experiments/domains/password-reset/profile.ts";
import "../../../experiments/domains/document-approval/profile.ts";
import { getDomainProfile } from "../domain/registry.ts";

const FEATURE = process.env.AGENT_FEATURE ?? "password/reset";

function pickLatestRun(): string {
  const root = "results";
  const cands = readdirSync(root)
    .filter((d) => d.startsWith("agent_run_"))
    .map((d) => ({ d, t: statSync(join(root, d)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  if (cands.length === 0) throw new Error("no agent_run_* directories found.");
  return join(root, cands[0].d);
}

function main() {
  const dir = process.argv[2] ?? pickLatestRun();
  console.log(`Replay from ${dir}`);
  const analysis = SpecAnalysisZ.parse(JSON.parse(readFileSync(join(dir, "1_analysis.json"), "utf-8")));
  const fsmFile = existsSync(join(dir, "2b_fsm_attempt2.json")) ? "2b_fsm_attempt2.json" : "2a_fsm_attempt1.json";
  const fsm = FSMCandidateZ.parse(JSON.parse(readFileSync(join(dir, fsmFile), "utf-8")).fsm);
  const profile = getDomainProfile(FEATURE);
  const plan = runMBTGenerator(fsm, { profile });
  console.log(`MBT: ${plan.paths.length} paths, transition coverage ${(plan.coverage_summary.coverage_ratio * 100).toFixed(0)}%`);
  const exec = runTestExecutor(plan, { feature: FEATURE });
  console.log(`Executor: pass=${exec.results.filter((r) => r.match).length}/${exec.results.length}, defects=${exec.defects_detected.join(",") || "(none)"}`);
  const md = renderTraceability({
    feature: FEATURE,
    analysis,
    fsm,
    fsmAttempts: existsSync(join(dir, "2b_fsm_attempt2.json")) ? 2 : 1,
    plan,
    exec,
    totalCostUsd: 0,
  });
  const resultsRoot = process.env.AGENT_RESULTS_DIR ?? "experiments/results";
  const out = join(resultsRoot, "traceability_replay.md");
  writeFileSync(out, md);
  console.log(`wrote ${out}`);
}

main();
