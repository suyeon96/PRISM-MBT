/**
 * 기존 agents/orchestrator.ts 가 떨어뜨린 results/agent_run_<ts>/ 산출물을
 * pipeline/{feature}/ 포맷으로 그대로 가져온다.
 *
 * 실제 LLM 출력 (이전 API 호출 결과) 을 commands 측 pipeline 으로 흘려보내
 * traceability / metrics 액션을 검증하는 용도.
 *
 *   $ npx tsx scripts/pipeline/replay_agent_run.ts results/agent_run_<ts> password/reset
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SpecAnalysisZ,
  FSMCandidateZ,
  TestPlanZ,
  ExecutionReportZ,
} from "./schema.ts";
import { emitStage, sha12 } from "./emit.ts";

function main(): void {
  const [src, feature] = process.argv.slice(2);
  if (!src || !feature) {
    console.error("usage: replay_agent_run.ts <agent_run_dir> <feature>");
    process.exit(1);
  }

  const analysis = SpecAnalysisZ.parse(JSON.parse(readFileSync(join(src, "1_analysis.json"), "utf8")));
  const attempt1 = JSON.parse(readFileSync(join(src, "2a_fsm_attempt1.json"), "utf8"));
  const fsm = FSMCandidateZ.parse(attempt1.fsm);
  const plan = TestPlanZ.parse(JSON.parse(readFileSync(join(src, "3_test_plan.json"), "utf8")));
  const exec = ExecutionReportZ.parse(JSON.parse(readFileSync(join(src, "4_execution_report.json"), "utf8")));

  const fsm_source = "spec/passwordReset.md";
  const fsm_source_hash = sha12(JSON.stringify(fsm));   // pure synthetic but stable per FSM content
  const common = { feature, fsm_source, fsm_source_hash, mode: "BE-only" as const };

  console.log(`replay: ${src} → pipeline/${feature}/`);

  emitStage({
    ...common,
    stage: "1_analysis",
    schema: SpecAnalysisZ,
    data: analysis,
    command: "/fdd:plan:spec",
    llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "replay:requirement-analyzer", cost_usd: 0 },
  });
  console.log("  ✓ 1_analysis");

  emitStage({
    ...common,
    stage: "2_fsm",
    schema: FSMCandidateZ,
    data: fsm,
    command: "/fdd:plan:spec",
    llm: { model: "claude-opus-4-7", temperature: 0, system_prompt: "replay:fsm-generator", cost_usd: 0 },
  });
  console.log("  ✓ 2_fsm");

  emitStage({
    ...common,
    stage: "3_test_plan",
    schema: TestPlanZ,
    data: plan,
    command: "/fdd:gen:scenario",
  });
  console.log("  ✓ 3_test_plan");

  emitStage({
    ...common,
    stage: "4a_be_execution",
    schema: ExecutionReportZ,
    data: exec,
    command: "/fdd:gen:be",
  });
  console.log("  ✓ 4a_be_execution");
}

main();
