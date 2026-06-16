/**
 * Pipeline emit CLI — JSON-stdin 디스패처.
 *
 * 슬래시 커맨드 (plan:spec, gen:scenario, /fdd:eval 등) 가 임시 .ts 파일을
 * 만들지 않고 Bash 한 줄로 호출할 수 있게 한다.
 *
 * 사용:
 *   echo '{...}' | npx tsx scripts/pipeline/cli.ts emit-stage
 *   npx tsx scripts/pipeline/cli.ts emit-stage < input.json
 *   npx tsx scripts/pipeline/cli.ts sha12-file path/to/file.yaml
 *
 * 액션:
 *   emit-stage         stdin JSON 은 EmitStageInput (schema 는 stage 로 자동 매핑)
 *   emit-fsm-attempt   stdin JSON 은 { feature, attempt, fsm, reasons }
 *   emit-fsm-meta      stdin JSON 은 { feature, meta }
 *   emit-evidence      stdin JSON 은 { feature, fsm_source, fsm_source_hash, mode, markdown, command }
 *   sha12-file <path>  파일 내용의 sha256 앞 12자를 stdout 에 출력 (개행 없음)
 *
 * 모든 emit 액션은 결과를 JSON 으로 stdout 에 출력한다.
 * 실패 시 stderr 에 메시지 + non-zero exit.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  SpecAnalysisZ,
  FSMCandidateZ,
  TestPlanZ,
  ExecutionReportZ,
  ManifestZ,
  type StageName,
} from "./schema.ts";
import {
  emitStage,
  emitFsmAttempt,
  emitFsmMeta,
  emitEvidence,
  featureDir,
  sha12,
} from "./emit.ts";
import { renderTraceability, type PipelineArtifacts } from "../agents/matrix.ts";
import type { ExecutionReport } from "../agents/types.ts";
// 도메인 profile 자동 등록 (side-effect imports). 외부 사용자는 이 줄을
// 자기 도메인 profile 로 교체하면 된다 — 코어는 그대로.
import "../../../experiments/domains/password-reset/profile.ts";
import "../../../experiments/domains/document-approval/profile.ts";
// NOTE: `metrics` 명령어는 본질적으로 도메인 종속 (B1 reference machine 과 비교).
// 현재 password-reset 만 비교 가능 — 다른 도메인에선 metrics 명령어를 사용하지 말 것.
// 향후 OSS 분리 시 이 부분을 experiments/scripts/ 로 옮길 예정.
import {
  ambiguityDetection,
  defectDetection,
  fsmFromLLM,
  humanCorrectionEffort,
  modelCompleteness,
  testCoverage,
  transitionOmission,
} from "../../../experiments/evaluation/metrics.ts";
import type { B3Output } from "../llm/schema.ts";

const STAGE_SCHEMA: Record<Exclude<StageName, "5_evidence">, z.ZodTypeAny> = {
  "1_analysis": SpecAnalysisZ,
  "2_fsm": FSMCandidateZ,
  "3_test_plan": TestPlanZ,
  "4a_be_execution": ExecutionReportZ,
  "4b_fe_execution": ExecutionReportZ,
};

function readStdin(): string {
  return readFileSync(0, "utf8");
}

function parseStdin<T>(): T {
  const raw = readStdin().trim();
  if (!raw) {
    throw new Error("stdin is empty — JSON payload required");
  }
  return JSON.parse(raw) as T;
}

function fail(msg: string): never {
  process.stderr.write(`${msg}\n`);
  process.exit(1);
}

function handleEmitStage(): void {
  const input = parseStdin<{
    feature: string;
    fsm_source: string;
    fsm_source_hash: string;
    mode: "BE-only" | "FE+BE";
    stage: Exclude<StageName, "5_evidence">;
    data: unknown;
    command: string;
    attempts?: number;
    llm?: { model: string; temperature: number; system_prompt: string; cost_usd: number };
  }>();
  const schema = STAGE_SCHEMA[input.stage];
  if (!schema) fail(`unknown stage: ${input.stage}`);
  const result = emitStage({
    feature: input.feature,
    fsm_source: input.fsm_source,
    fsm_source_hash: input.fsm_source_hash,
    mode: input.mode,
    stage: input.stage,
    schema,
    data: input.data,
    command: input.command,
    attempts: input.attempts,
    llm: input.llm,
  });
  process.stdout.write(JSON.stringify(result, null, 2));
}

function handleEmitFsmAttempt(): void {
  const input = parseStdin<Parameters<typeof emitFsmAttempt>[0]>();
  const result = emitFsmAttempt(input);
  process.stdout.write(JSON.stringify(result, null, 2));
}

function handleEmitFsmMeta(): void {
  const input = parseStdin<Parameters<typeof emitFsmMeta>[0]>();
  const result = emitFsmMeta(input);
  process.stdout.write(JSON.stringify(result, null, 2));
}

function handleEmitEvidence(): void {
  const input = parseStdin<Parameters<typeof emitEvidence>[0]>();
  const result = emitEvidence(input);
  process.stdout.write(JSON.stringify(result, null, 2));
}

/**
 * pipeline/{feature}/ 의 stage 1-4 산출물을 모아 traceability.md 를 생성하고
 * emit-evidence 로 5_traceability.md + manifest 의 5_evidence stage 를 기록한다.
 *
 * 4a / 4b 가 둘 다 있으면 results 와 defects_detected 를 union 한다.
 * 누락된 stage 가 있으면 어떤 stage 가 없는지 알려주고 중단한다.
 */
function handleTraceability(): void {
  const { feature } = parseStdin<{ feature: string }>();
  if (!feature) fail("traceability: 'feature' 필드 필요");

  const dir = featureDir(feature);
  const manifestPath = join(dir, "manifest.json");
  if (!existsSync(manifestPath)) fail(`manifest not found: ${manifestPath}`);
  const manifest = ManifestZ.parse(JSON.parse(readFileSync(manifestPath, "utf8")));

  function loadJson<T extends z.ZodTypeAny>(file: string, schema: T): z.infer<T> {
    const path = join(dir, file);
    if (!existsSync(path)) fail(`required stage file missing: ${file} (run prior commands first)`);
    return schema.parse(JSON.parse(readFileSync(path, "utf8")));
  }

  const analysis = loadJson("1_analysis.json", SpecAnalysisZ);
  const fsm = loadJson("2_fsm.json", FSMCandidateZ);
  const plan = loadJson("3_test_plan.json", TestPlanZ);

  const has4a = existsSync(join(dir, "4a_be_execution.json"));
  const has4b = existsSync(join(dir, "4b_fe_execution.json"));
  if (!has4a && !has4b) fail("no execution stage found (4a_be_execution.json or 4b_fe_execution.json)");

  let exec: ExecutionReport;
  if (has4a && has4b) {
    const a = loadJson("4a_be_execution.json", ExecutionReportZ);
    const b = loadJson("4b_fe_execution.json", ExecutionReportZ);
    const merged = [...a.results, ...b.results];
    exec = {
      results: merged,
      defects_detected: Array.from(new Set([...a.defects_detected, ...b.defects_detected])),
      pass_rate: merged.filter((r) => r.match).length / Math.max(merged.length, 1),
    };
  } else {
    exec = loadJson(has4a ? "4a_be_execution.json" : "4b_fe_execution.json", ExecutionReportZ);
  }

  const fsmAttempts = manifest.stages["2_fsm"]?.attempts ?? 1;

  const artifacts: PipelineArtifacts = {
    feature,
    analysis,
    fsm,
    fsmAttempts,
    plan,
    exec,
    totalCostUsd: manifest.total_cost_usd,
  };
  const markdown = renderTraceability(artifacts);

  const result = emitEvidence({
    feature,
    fsm_source: manifest.fsm_source,
    fsm_source_hash: manifest.fsm_source_hash,
    mode: manifest.mode,
    markdown,
    command: "/fdd:eval:traceability",
  });
  process.stdout.write(JSON.stringify({
    ...result,
    summary: {
      requirements: analysis.requirements.length,
      ambiguities: analysis.ambiguities.length,
      states: fsm.states.length,
      transitions: fsm.transitions.length,
      paths: plan.paths.length,
      transition_coverage: plan.coverage_summary.coverage_ratio,
      defects_detected: exec.defects_detected,
      pass_rate: exec.pass_rate,
      fsm_attempts: fsmAttempts,
      total_cost_usd: manifest.total_cost_usd,
    },
  }, null, 2));
}

/**
 * § 6 의 6개 지표를 pipeline 산출물에 대해 계산한다.
 * 비교 기준은 B1 = passwordResetMachine (evaluation/metrics.ts 의 하드코딩 baseline).
 * password-reset 와 다른 도메인의 feature 에 대해서는 normalize 가 어긋나 의미 없는 값이 나옴 — 호출자 책임.
 */
function handleMetrics(): void {
  const { feature } = parseStdin<{ feature: string }>();
  if (!feature) fail("metrics: 'feature' 필드 필요");

  const dir = featureDir(feature);
  function loadJson<T extends z.ZodTypeAny>(file: string, schema: T): z.infer<T> {
    const path = join(dir, file);
    if (!existsSync(path)) fail(`required stage file missing: ${file}`);
    return schema.parse(JSON.parse(readFileSync(path, "utf8")));
  }

  const analysis = loadJson("1_analysis.json", SpecAnalysisZ);
  const fsm = loadJson("2_fsm.json", FSMCandidateZ);
  const plan = loadJson("3_test_plan.json", TestPlanZ);

  // pipeline → B3Output 어댑터. satisfies_requirements 같은 FDD 메타는 비교 대상이 아니므로 drop.
  const b3: B3Output = {
    states: fsm.states,
    events: fsm.events,
    transitions: fsm.transitions.map((t) => ({
      from: t.from,
      event: t.event,
      to: t.to,
      guard: t.guard ?? null,
    })),
    ambiguities: analysis.ambiguities,
    test_paths: plan.paths.map((p) => ({
      id: p.id,
      events: p.events,
      expected_final_state: p.expected_final_state,
    })),
  };

  const sig = fsmFromLLM(b3);

  const m1 = modelCompleteness(sig);
  const m2 = transitionOmission(sig);
  const m3 = ambiguityDetection({ ambiguities: analysis.ambiguities });
  const m4 = testCoverage(b3);
  const m5 = defectDetection(b3);
  const m6 = humanCorrectionEffort(sig);

  process.stdout.write(
    JSON.stringify(
      {
        feature,
        baseline: "B1 / password-reset",
        metrics: {
          "1_model_completeness":     { value: m1 },
          "2_transition_omission":    { value: m2 },
          "3_ambiguity_detection":    { value: m3.ratio, matched: m3.matched, missed: m3.missed },
          "4_test_coverage":          { value: m4.ratio, covered: m4.covered.length, uncovered: m4.uncovered.length },
          "5_defect_detection":       { value: m5.ratio, detected: m5.detected },
          "6_human_correction_effort":{ value: m6 },
        },
      },
      null,
      2,
    ),
  );
}

function handleSha12File(path: string | undefined): void {
  if (!path) fail("sha12-file: path argument required");
  const content = readFileSync(path!, "utf8");
  process.stdout.write(sha12(content));
}

function main(): void {
  const [action, ...rest] = process.argv.slice(2);
  try {
    switch (action) {
      case "emit-stage":        return handleEmitStage();
      case "emit-fsm-attempt":  return handleEmitFsmAttempt();
      case "emit-fsm-meta":     return handleEmitFsmMeta();
      case "emit-evidence":     return handleEmitEvidence();
      case "traceability":      return handleTraceability();
      case "metrics":           return handleMetrics();
      case "sha12-file":        return handleSha12File(rest[0]);
      case undefined:
      case "":
      case "-h":
      case "--help":
        process.stdout.write(USAGE);
        return;
      default:
        fail(`unknown action: ${action}\n${USAGE}`);
    }
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
  }
}

const USAGE = `pipeline cli — JSON-stdin dispatcher

usage:
  npx tsx scripts/pipeline/cli.ts <action> [args]

actions:
  emit-stage         stdin: EmitStageInput JSON (schema auto-mapped from stage)
  emit-fsm-attempt   stdin: { feature, attempt, fsm, reasons } JSON
  emit-fsm-meta      stdin: { feature, meta } JSON
  emit-evidence      stdin: { feature, fsm_source, fsm_source_hash, mode, markdown, command } JSON
  traceability       stdin: { feature } JSON — loads stage 1-4 → renderTraceability → emit-evidence
  metrics            stdin: { feature } JSON — 6 metrics vs B1 (password-reset baseline)
  sha12-file <path>  read file → print sha256[:12] to stdout

env:
  FDD_PIPELINE_ROOT  pipeline root directory (default "pipeline")
`;

main();
