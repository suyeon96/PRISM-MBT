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

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("[FATAL] ANTHROPIC_API_KEY 가 .env 에 없습니다.");
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const resultsRoot = process.env.AGENT_RESULTS_DIR ?? "experiments/results";
  const outDir = join(resultsRoot, `agent_run_${stamp}`);
  mkdirSync(outDir, { recursive: true });
  let totalCost = 0;
  let fsmAttempts = 0;

  const profileForSpec = getDomainProfile(FEATURE);
  const specText = readFileSync(profileForSpec.specPath, "utf-8");

  console.log(`┌─ Agent 1: RequirementAnalyzer (feature=${FEATURE})`);
  const a1 = await runRequirementAnalyzer(MODEL, { specText });
  totalCost += a1.cost_usd;
  writeFileSync(join(outDir, "1_analysis.json"), JSON.stringify(a1.analysis, null, 2));
  console.log(`│  ${a1.analysis.requirements.length} reqs, ${a1.analysis.ambiguities.length} ambs, $${a1.cost_usd.toFixed(4)}`);

  console.log("├─ Agent 2: FSMGenerator");
  const refineOptions = { sutEventHints: profileForSpec.sutEventHints };
  let attempt = await runFSMGenerator(a1.analysis, MODEL, undefined, refineOptions);
  fsmAttempts = 1;
  totalCost += attempt.cost_usd;
  let reasons = validateFSM(attempt.fsm);
  // saga compensation 시연용: 환경변수로 강제 fail 주입
  if (process.env.AGENT_SIMULATE_BAD_FSM === "1" && reasons.length === 0) {
    reasons = ["[simulated] state \"orphan\" is unreachable from initial"];
    console.log("│  ⚠ AGENT_SIMULATE_BAD_FSM=1 → injecting validation failure for saga demo");
  }
  writeFileSync(join(outDir, "2a_fsm_attempt1.json"), JSON.stringify({ fsm: attempt.fsm, reasons }, null, 2));
  if (reasons.length > 0) {
    console.log(`│  ❗ validation failed (${reasons.length} reason(s)) → triggering saga compensation`);
    for (const r of reasons) console.log(`│     - ${r}`);
    attempt = await runFSMGenerator(a1.analysis, MODEL, {
      previous: attempt.fsm,
      reasons,
    }, refineOptions);
    fsmAttempts = 2;
    totalCost += attempt.cost_usd;
    reasons = validateFSM(attempt.fsm);
    writeFileSync(join(outDir, "2b_fsm_attempt2.json"), JSON.stringify({ fsm: attempt.fsm, reasons }, null, 2));
    if (reasons.length > 0) {
      console.error(`│  ❌ retry also failed (${reasons.length} reason(s)) — abort`);
      process.exit(2);
    }
  }
  console.log(`│  ${attempt.fsm.states.length} states / ${attempt.fsm.events.length} events / ${attempt.fsm.transitions.length} transitions (attempts=${fsmAttempts}, total cost=$${totalCost.toFixed(4)})`);
  const fsm = attempt.fsm;

  console.log("├─ Agent 3: MBTGenerator (algorithmic, no LLM)");
  const plan = runMBTGenerator(fsm, { profile: profileForSpec });
  writeFileSync(join(outDir, "3_test_plan.json"), JSON.stringify(plan, null, 2));
  console.log(`│  ${plan.paths.length} paths, transition coverage ${(plan.coverage_summary.coverage_ratio * 100).toFixed(0)}%`);

  console.log("├─ Agent 4: TestExecutor");
  const exec = runTestExecutor(plan, { feature: FEATURE });
  writeFileSync(join(outDir, "4_execution_report.json"), JSON.stringify(exec, null, 2));
  const fails = exec.results.filter((r) => !r.match);
  console.log(`│  pass=${exec.results.length - fails.length}/${exec.results.length}, defects detected=${exec.defects_detected.join(",") || "(none)"}`);

  console.log("└─ Agent 5: EvidenceCollector");
  const md = renderTraceability({
    feature: FEATURE,
    analysis: a1.analysis,
    fsm,
    fsmAttempts,
    plan,
    exec,
    totalCostUsd: totalCost,
  });
  const tracePath = join(
    resultsRoot,
    process.env.AGENT_SIMULATE_BAD_FSM === "1" ? "traceability_saga.md" : "traceability.md",
  );
  writeFileSync(tracePath, md);
  writeFileSync(join(outDir, "5_traceability.md"), md);
  console.log(`   wrote ${tracePath}`);

  console.log("\n══════════════════════════════════════════════════════════════");
  console.log(`Agent pipeline complete — model=${MODEL}, attempts=${fsmAttempts}, cost=$${totalCost.toFixed(4)}`);
  console.log(`Defect detection: ${exec.defects_detected.length} caught (catalog size depends on domain)`);
  console.log(`Artifacts in ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
