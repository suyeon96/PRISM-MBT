/**
 * Orchestrator — SagaLLM 스타일 순차 실행 + 1군데 compensation.
 *
 *   $ npm run agent:demo
 *
 * 흐름:
 *   1. RequirementAnalyzer
 *   2. FSMGenerator  → validate
 *        ↳ 실패시 reasons 를 prompt 에 넣어 재호출 (max 1회). 여전히 실패면 abort.
 *   3. MBTGenerator   (algorithmic)
 *   4. TestExecutor
 *   5. EvidenceCollector → results/traceability.md
 *
 * 모든 step 의 LLM 입출력 + 검증 결과를 results/agent_run_<ts>/ 에 dump.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runRequirementAnalyzer } from "./parse.ts";
import { runFSMGenerator, validateFSM } from "./refine.ts";
import { runMBTGenerator } from "./integrate.ts";
import { runTestExecutor } from "./simulate.ts";
import { renderTraceability } from "./matrix.ts";
import { getDomainProfile } from "../domain/registry.ts";
import type { SupportedModel } from "../llm/client.ts";
// 도메인 profile 등록 (side-effect import) — 외부 사용자는 자기 profile 을 여기서 import.
import "../../../experiments/domains/password-reset/profile.ts";
import "../../../experiments/domains/document-approval/profile.ts";

const MODEL: SupportedModel =
  (process.env.AGENT_MODEL as SupportedModel) ?? "claude-opus-4-7";

const FEATURE = process.env.AGENT_FEATURE ?? "password/reset";

export interface OrchestratorRunOptions {
  feature?: string;                 // default: env AGENT_FEATURE | "password/reset"
  model?: SupportedModel;           // default: env AGENT_MODEL | claude-opus-4-7
  resultsRoot?: string;             // default: env AGENT_RESULTS_DIR | "experiments/results"
  runLabel?: string;                // outDir suffix 식별자 (e.g. "run3")
  silent?: boolean;                 // console.log 생략
}

export interface OrchestratorRunResult {
  feature: string;
  outDir: string;
  fsmAttempts: number;
  totalCostUsd: number;
  paths: number;
  transitionsTotal: number;
  coverageRatio: number;
  passRate: number;
  defectsDetected: string[];
  paths_unique: number;
}

export async function runOrchestrator(options: OrchestratorRunOptions = {}): Promise<OrchestratorRunResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("[FATAL] ANTHROPIC_API_KEY 가 .env 에 없습니다.");
  }
  const feature = options.feature ?? FEATURE;
  const model = options.model ?? MODEL;
  const resultsRoot = options.resultsRoot ?? process.env.AGENT_RESULTS_DIR ?? "experiments/results";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const suffix = options.runLabel ? `_${options.runLabel}` : "";
  const outDir = join(resultsRoot, `agent_run_${stamp}${suffix}`);
  mkdirSync(outDir, { recursive: true });
  const log = options.silent ? (() => {}) : (msg: string) => console.log(msg);

  let totalCost = 0;
  let fsmAttempts = 0;

  const profileForSpec = getDomainProfile(feature);
  const specText = readFileSync(profileForSpec.specPath, "utf-8");

  log(`┌─ Agent 1: RequirementAnalyzer (feature=${feature})`);
  const a1 = await runRequirementAnalyzer(model, { specText });
  totalCost += a1.cost_usd;
  writeFileSync(join(outDir, "1_analysis.json"), JSON.stringify(a1.analysis, null, 2));
  log(`│  ${a1.analysis.requirements.length} reqs, ${a1.analysis.ambiguities.length} ambs, $${a1.cost_usd.toFixed(4)}`);

  log("├─ Agent 2: FSMGenerator");
  const refineOptions = { sutEventHints: profileForSpec.sutEventHints };
  let attempt = await runFSMGenerator(a1.analysis, model, undefined, refineOptions);
  fsmAttempts = 1;
  totalCost += attempt.cost_usd;
  let reasons = validateFSM(attempt.fsm);
  // saga compensation 시연용: 환경변수로 강제 fail 주입
  if (process.env.AGENT_SIMULATE_BAD_FSM === "1" && reasons.length === 0) {
    reasons = ["[simulated] state \"orphan\" is unreachable from initial"];
    log("│  ⚠ AGENT_SIMULATE_BAD_FSM=1 → injecting validation failure for saga demo");
  }
  writeFileSync(join(outDir, "2a_fsm_attempt1.json"), JSON.stringify({ fsm: attempt.fsm, reasons }, null, 2));
  if (reasons.length > 0) {
    log(`│  ❗ validation failed (${reasons.length} reason(s)) → triggering saga compensation`);
    for (const r of reasons) log(`│     - ${r}`);
    attempt = await runFSMGenerator(a1.analysis, model, {
      previous: attempt.fsm,
      reasons,
    }, refineOptions);
    fsmAttempts = 2;
    totalCost += attempt.cost_usd;
    reasons = validateFSM(attempt.fsm);
    writeFileSync(join(outDir, "2b_fsm_attempt2.json"), JSON.stringify({ fsm: attempt.fsm, reasons }, null, 2));
    if (reasons.length > 0) {
      throw new Error(`saga retry failed (${reasons.length} reason(s)): ${reasons.join("; ")}`);
    }
  }
  log(`│  ${attempt.fsm.states.length} states / ${attempt.fsm.events.length} events / ${attempt.fsm.transitions.length} transitions (attempts=${fsmAttempts}, total cost=$${totalCost.toFixed(4)})`);
  const fsm = attempt.fsm;

  log("├─ Agent 3: MBTGenerator (algorithmic, no LLM)");
  const plan = runMBTGenerator(fsm, { profile: profileForSpec });
  writeFileSync(join(outDir, "3_test_plan.json"), JSON.stringify(plan, null, 2));
  log(`│  ${plan.paths.length} paths, transition coverage ${(plan.coverage_summary.coverage_ratio * 100).toFixed(0)}%`);

  log("├─ Agent 4: TestExecutor");
  const exec = runTestExecutor(plan, { feature });
  writeFileSync(join(outDir, "4_execution_report.json"), JSON.stringify(exec, null, 2));
  const fails = exec.results.filter((r) => !r.match);
  log(`│  pass=${exec.results.length - fails.length}/${exec.results.length}, defects detected=${exec.defects_detected.join(",") || "(none)"}`);

  log("└─ Agent 5: EvidenceCollector");
  const md = renderTraceability({
    feature,
    analysis: a1.analysis,
    fsm,
    fsmAttempts,
    plan,
    exec,
    totalCostUsd: totalCost,
  });
  if (!options.runLabel) {
    // CLI 진입 (단발) 일 때만 최상위 traceability.md 갱신
    const tracePath = join(
      resultsRoot,
      process.env.AGENT_SIMULATE_BAD_FSM === "1" ? "traceability_saga.md" : "traceability.md",
    );
    writeFileSync(tracePath, md);
    log(`   wrote ${tracePath}`);
  }
  writeFileSync(join(outDir, "5_traceability.md"), md);

  log("\n══════════════════════════════════════════════════════════════");
  log(`Agent pipeline complete — model=${model}, attempts=${fsmAttempts}, cost=$${totalCost.toFixed(4)}`);
  log(`Defect detection: ${exec.defects_detected.length} caught (catalog size depends on domain)`);
  log(`Artifacts in ${outDir}`);

  return {
    feature,
    outDir,
    fsmAttempts,
    totalCostUsd: totalCost,
    paths: plan.paths.length,
    transitionsTotal: plan.coverage_summary.transitions_total,
    coverageRatio: plan.coverage_summary.coverage_ratio,
    passRate: exec.pass_rate,
    defectsDetected: [...exec.defects_detected],
    paths_unique: plan.paths.length,
  };
}

// CLI 진입: tsx prism/src/agents/orchestrator.ts (or npm run agent:demo).
// 라이브러리 진입은 runOrchestrator() 를 직접 호출.
// import.meta.url 이 메인 모듈일 때만 실행.
const isMainModule =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("orchestrator.ts");
if (isMainModule) {
  runOrchestrator().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
