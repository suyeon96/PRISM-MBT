/**
 * Pipeline 산출물 emitter.
 *
 * 각 커맨드(plan:spec, plan:review, gen:scenario, gen:be 등)가 stage 완료 시
 * 호출한다. manifest.json 을 누적 업데이트하고 system prompt 를 dedup 저장한다.
 *
 * 루트는 `FDD_PIPELINE_ROOT` 환경변수로 override 가능 (default "pipeline").
 *
 * 사용 예:
 *   emitStage({
 *     feature: "trial/subject/enroll",
 *     fsm_source: "specs/trial/subject/enroll.machine.yaml",
 *     fsm_source_hash: "a3f9c2b1...",
 *     mode: "BE-only",
 *     stage: "1_analysis",
 *     schema: SpecAnalysisZ,
 *     data: analysisData,
 *     command: "/fdd:plan:spec",
 *     llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "...", cost_usd: 0.012 },
 *   });
 *
 *   emitFsmAttempt({ feature, attempt: 1, fsm, reasons: ["state 'orphan' unreachable"] });
 *   emitEvidence({ feature, markdown: traceabilityMd, command: "/fdd:eval" });
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import type { FSMCandidate } from "../../agents/types.ts";
import {
  ManifestZ,
  SCHEMA_VERSION,
  StageNameZ,
  FsmAttemptZ,
  FsmMetaZ,
  type FsmMeta,
  type Manifest,
  type ProjectMode,
  type StageMeta,
  type StageName,
} from "./schema.ts";

export function pipelineRoot(): string {
  return process.env.FDD_PIPELINE_ROOT ?? "pipeline";
}

export function featureDir(feature: string): string {
  return join(pipelineRoot(), feature);
}

function manifestPath(feature: string): string {
  return join(featureDir(feature), "manifest.json");
}

/** sha256 hex 앞 12자. fsm_source_hash 와 동일 형식. */
export function sha12(content: string): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 12);
}

function loadOrInitManifest(args: {
  feature: string;
  fsm_source: string;
  fsm_source_hash: string;
  mode: ProjectMode;
}): Manifest {
  const path = manifestPath(args.feature);
  if (existsSync(path)) {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    return ManifestZ.parse(raw);
  }
  return ManifestZ.parse({
    schema_version: SCHEMA_VERSION,
    feature: args.feature,
    fsm_source: args.fsm_source,
    fsm_source_hash: args.fsm_source_hash,
    mode: args.mode,
    stages: {},
    total_cost_usd: 0,
  });
}

function saveManifest(feature: string, manifest: Manifest): void {
  const path = manifestPath(feature);
  mkdirSync(dirname(path), { recursive: true });
  // 검증 후 저장 — 누적 과정에서 스키마가 깨지면 즉시 throw 한다.
  const checked = ManifestZ.parse(manifest);
  writeFileSync(path, JSON.stringify(checked, null, 2));
}

/** system prompt 를 hash 기반으로 dedup 저장. hash 반환. */
function savePrompt(feature: string, prompt: string): string {
  const hash = sha12(prompt);
  const path = join(featureDir(feature), "prompts", `${hash}.txt`);
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, prompt);
  }
  return hash;
}

export type LlmMeta = {
  model: string;
  temperature: number;
  system_prompt: string;
  cost_usd: number;
};

export type EmitStageInput<S extends z.ZodTypeAny> = {
  feature: string;
  fsm_source: string;
  fsm_source_hash: string;
  mode: ProjectMode;
  stage: Exclude<StageName, "5_evidence">;
  schema: S;
  data: z.infer<S>;
  command: string;
  /** saga 재시도 횟수. 1 회 통과면 생략. */
  attempts?: number;
  /** LLM 호출 stage 면 채운다. 생략 시 algorithmic 으로 기록. */
  llm?: LlmMeta;
};

const STAGE_FILENAME: Record<StageName, string> = {
  "1_analysis": "1_analysis.json",
  "2_fsm": "2_fsm.json",
  "3_test_plan": "3_test_plan.json",
  "4a_be_execution": "4a_be_execution.json",
  "4b_fe_execution": "4b_fe_execution.json",
  "5_evidence": "5_traceability.md",
};

export type EmitResult = {
  written: string[];
  manifest_path: string;
};

/**
 * 1~4 stage 의 JSON 산출물을 떨어뜨리고 manifest 를 업데이트한다.
 * stage "5_evidence" 는 markdown 이므로 emitEvidence() 를 따로 쓴다.
 */
export function emitStage<S extends z.ZodTypeAny>(input: EmitStageInput<S>): EmitResult {
  // StageNameZ.enum 에 없는 stage 가 들어오는 걸 컴파일 타임 + 런타임 둘 다 차단.
  StageNameZ.parse(input.stage);

  const parsed = input.schema.parse(input.data);

  const dir = featureDir(input.feature);
  const dataPath = join(dir, STAGE_FILENAME[input.stage]);
  mkdirSync(dir, { recursive: true });
  writeFileSync(dataPath, JSON.stringify(parsed, null, 2));

  const written: string[] = [dataPath];

  let promptHash: string | null = null;
  if (input.llm) {
    promptHash = savePrompt(input.feature, input.llm.system_prompt);
    written.push(join(dir, "prompts", `${promptHash}.txt`));
  }

  const manifest = loadOrInitManifest({
    feature: input.feature,
    fsm_source: input.fsm_source,
    fsm_source_hash: input.fsm_source_hash,
    mode: input.mode,
  });

  const stageMeta: StageMeta = {
    ts: new Date().toISOString(),
    command: input.command,
    model: input.llm?.model ?? null,
    temperature: input.llm?.temperature ?? null,
    attempts: input.attempts ?? 1,
    cost_usd: input.llm?.cost_usd ?? 0,
    system_prompt_hash: promptHash,
  };
  manifest.stages[input.stage] = stageMeta;

  manifest.total_cost_usd = Number(
    Object.values(manifest.stages)
      .reduce((sum, s) => sum + s.cost_usd, 0)
      .toFixed(6),
  );

  saveManifest(input.feature, manifest);

  return { written, manifest_path: manifestPath(input.feature) };
}

/**
 * Saga attempt 파일만 떨어뜨린다. manifest 는 건드리지 않는다.
 * 모든 attempt 가 끝난 뒤 호출자가 emitStage("2_fsm", { attempts, llm: { cost_usd: 누적 } })
 * 로 최종 FSM 과 누적 카운트/비용을 기록한다.
 *
 * Saga 가 수렴 실패해서 abort 되는 경우 — 2_fsm.json 은 생성되지 않으며
 * manifest.stages["2_fsm"] 도 없는 상태로 남는다. 시도 흔적만 2_attempts/ 에 남는다.
 */
export function emitFsmAttempt(input: {
  feature: string;
  attempt: number;
  fsm: FSMCandidate;
  reasons: string[];
}): { written: string } {
  if (input.attempt < 1 || !Number.isInteger(input.attempt)) {
    throw new Error(`attempt must be a positive integer, got ${input.attempt}`);
  }
  const payload = FsmAttemptZ.parse({ fsm: input.fsm, reasons: input.reasons });
  const path = join(featureDir(input.feature), "2_attempts", `attempt${input.attempt}.json`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(payload, null, 2));
  return { written: path };
}

/**
 * FDD 전용 sidecar — stories/api/actors 를 2_fsm_meta.json 으로 떨어뜨린다.
 * manifest 는 건드리지 않는다 (5-Agent 비교 대상이 아니므로 stage 가 아님).
 *
 * emitStage("2_fsm", ...) 와 같은 디렉토리에 나란히 놓인다.
 */
export function emitFsmMeta(input: {
  feature: string;
  meta: FsmMeta;
}): { written: string } {
  const parsed = FsmMetaZ.parse(input.meta);
  const path = join(featureDir(input.feature), "2_fsm_meta.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(parsed, null, 2));
  return { written: path };
}

/**
 * 5_traceability.md 출력. manifest 에 "5_evidence" stage 항목 추가.
 * EvidenceCollector 는 LLM 미사용이므로 llm 인자는 없다.
 */
export function emitEvidence(input: {
  feature: string;
  fsm_source: string;
  fsm_source_hash: string;
  mode: ProjectMode;
  markdown: string;
  command: string;
}): EmitResult {
  const dir = featureDir(input.feature);
  const filePath = join(dir, STAGE_FILENAME["5_evidence"]);
  mkdirSync(dir, { recursive: true });
  writeFileSync(filePath, input.markdown);

  const manifest = loadOrInitManifest({
    feature: input.feature,
    fsm_source: input.fsm_source,
    fsm_source_hash: input.fsm_source_hash,
    mode: input.mode,
  });

  manifest.stages["5_evidence"] = {
    ts: new Date().toISOString(),
    command: input.command,
    model: null,
    temperature: null,
    attempts: 1,
    cost_usd: 0,
    system_prompt_hash: null,
  };

  saveManifest(input.feature, manifest);

  return { written: [filePath], manifest_path: manifestPath(input.feature) };
}
