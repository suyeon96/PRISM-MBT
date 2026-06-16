/**
 * Pipeline 산출물 스키마.
 *
 * commands/ 가 떨어뜨리는 JSON 의 형식을 정의한다.
 * 5-Agent 비교가 성립하려면 agents/types.ts 의 스키마를 그대로 재사용해야 한다 —
 * FDD 전용 메타(stories/api/actors)는 별 파일(FsmMetaZ)로 빼서 비교 대상에서 제외한다.
 *
 * 디렉토리 모양:
 *   pipeline/{feature}/
 *     manifest.json              ManifestZ
 *     prompts/{hash}.txt         dedup 된 시스템 프롬프트 원문
 *     1_analysis.json            SpecAnalysisZ
 *     2_fsm.json                 FSMCandidateZ   ← 비교용 normalized
 *     2_fsm_meta.json            FsmMetaZ        ← FDD 전용, 비교 제외
 *     2_attempts/attempt{n}.json FsmAttemptZ     ← saga 흔적
 *     3_test_plan.json           TestPlanZ
 *     4a_be_execution.json       ExecutionReportZ
 *     4b_fe_execution.json       ExecutionReportZ  (FE+BE 모드 한정)
 *     5_traceability.md
 */
import { z } from "zod";
import {
  SpecAnalysisZ,
  FSMCandidateZ,
  TestPlanZ,
  ExecutionReportZ,
} from "../../agents/types.ts";

export const SCHEMA_VERSION = "1" as const;

export const StageNameZ = z.enum([
  "1_analysis",
  "2_fsm",
  "3_test_plan",
  "4a_be_execution",
  "4b_fe_execution",
  "5_evidence",
]);

export const ProjectModeZ = z.enum(["BE-only", "FE+BE"]);

/**
 * 한 stage 의 실행 메타.
 * - LLM 호출 stage: model/temperature/system_prompt_hash/cost_usd 모두 채워진다.
 * - Algorithmic stage (3_test_plan 등): model/temperature/system_prompt_hash = null, cost_usd = 0.
 */
export const StageMetaZ = z.object({
  ts: z.string(),                                // ISO timestamp
  command: z.string(),                           // 예: "/fdd:plan:spec"
  model: z.string().nullable(),                  // null = no LLM
  temperature: z.number().nullable(),
  attempts: z.number().int().positive().default(1),
  cost_usd: z.number().nonnegative().default(0),
  system_prompt_hash: z.string().nullable(),     // sha256[:12], null = no LLM
});

export const ManifestZ = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  feature: z.string(),                           // "trial/subject/enroll"
  fsm_source: z.string(),                        // "specs/trial/subject/enroll.machine.yaml"
  fsm_source_hash: z.string(),                   // sha256[:12], gen:* stale 감지와 동일 형식
  mode: ProjectModeZ,
  stages: z.record(StageNameZ, StageMetaZ).default({}),
  total_cost_usd: z.number().nonnegative().default(0),
});

/**
 * FDD 전용 FSM 메타. 5-Agent 비교 대상이 아니라 별 파일로 분리.
 * baseline2/3 은 stories/api/actors 개념이 없으므로 같이 두면 비교가 불공정해진다.
 */
export const FsmMetaZ = z.object({
  stories: z.array(
    z.object({
      id: z.string(),
      actor: z.string(),
      action: z.string(),
    }),
  ),
  api: z.array(z.string()),
  actors: z.array(z.string()),
});

/**
 * Saga attempt 산출물. reasons === [] 이면 통과.
 * orchestrator.ts 의 2a/2b 형식 — { fsm, reasons } — 과 호환.
 */
export const FsmAttemptZ = z.object({
  fsm: FSMCandidateZ,
  reasons: z.array(z.string()),
});

export type StageName = z.infer<typeof StageNameZ>;
export type ProjectMode = z.infer<typeof ProjectModeZ>;
export type StageMeta = z.infer<typeof StageMetaZ>;
export type Manifest = z.infer<typeof ManifestZ>;
export type FsmMeta = z.infer<typeof FsmMetaZ>;
export type FsmAttempt = z.infer<typeof FsmAttemptZ>;

export { SpecAnalysisZ, FSMCandidateZ, TestPlanZ, ExecutionReportZ };
