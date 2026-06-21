/**
 * Agent 간 메시지 스키마 (zod). Orchestrator 가 각 단계마다 검증 → saga compensation 트리거.
 *
 * 흐름:
 *   spec(text)
 *     → RequirementAnalyzer → SpecAnalysis
 *     → FSMGenerator        → FSMCandidate          (검증 실패시 재시도)
 *     → MBTGenerator        → TestPlan              (algorithmic, no LLM)
 *     → TestExecutor        → ExecutionReport
 *     → EvidenceCollector   → TraceabilityReport
 */
import { z } from "zod";

export const RequirementZ = z.object({
  id: z.string(),
  text: z.string(),
});

export const AmbiguityZ = z.object({
  requirement_id: z.string(),
  phrase: z.string(),
  kind: z.enum(["missing_quantification", "underspecified_criteria", "missing_case"]),
  question: z.string(),
});

export const SpecAnalysisZ = z.object({
  requirements: z.array(RequirementZ),
  ambiguities: z.array(AmbiguityZ),
  resolved_assumptions: z.array(
    z.object({ ambiguity_id: z.string(), assumption: z.string() }),
  ),
});

export const TransitionZ = z.object({
  from: z.string(),
  event: z.string(),
  to: z.string(),
  guard: z.string().nullable().optional(),
  satisfies_requirements: z.array(z.string()).default([]),
});

export const FSMCandidateZ = z.object({
  states: z.array(z.string()),
  events: z.array(z.string()),
  initial: z.string(),
  finals: z.array(z.string()).default([]),
  transitions: z.array(TransitionZ),
});

export const TestPathZ = z.object({
  id: z.string(),
  events: z.array(z.string()),
  expected_final_state: z.string(),
  rationale: z.string(),
});

export const TestPlanZ = z.object({
  paths: z.array(TestPathZ),
  coverage_summary: z.object({
    states_covered: z.array(z.string()),
    transitions_covered: z.array(z.string()),
    transitions_total: z.number(),
    coverage_ratio: z.number(),
    // Phase 9 (B): guard 텍스트의 정수 임계 + cycle 으로 boundary path 자동 추가된 목록.
    // 누적 카운터/시간 임계 결함 탐지를 위해 transition coverage 위에 얹는 추가 정책.
    boundary_paths_added: z.array(z.string()).optional(),
  }),
});

export const ExecutionResultZ = z.object({
  path_id: z.string(),
  events: z.array(z.string()),
  expected_final_state: z.string(),
  actual_final_state: z.string(),
  match: z.boolean(),
  trace: z.array(z.string()),
  hypothesized_defect: z.string().nullable(),
  // canonical 매핑 후 도메인 SUT 어휘에 속하지 않아 drop 된 이벤트.
  // 비어 있으면 vocabulary mismatch 없음 — 실패가 진짜 defect signal.
  dropped_events: z.array(z.string()).optional(),
});

export const ExecutionReportZ = z.object({
  results: z.array(ExecutionResultZ),
  defects_detected: z.array(z.string()),
  pass_rate: z.number(),
});

export type Requirement = z.infer<typeof RequirementZ>;
export type Ambiguity = z.infer<typeof AmbiguityZ>;
export type SpecAnalysis = z.infer<typeof SpecAnalysisZ>;
export type Transition = z.infer<typeof TransitionZ>;
export type FSMCandidate = z.infer<typeof FSMCandidateZ>;
export type TestPath = z.infer<typeof TestPathZ>;
export type TestPlan = z.infer<typeof TestPlanZ>;
export type ExecutionResult = z.infer<typeof ExecutionResultZ>;
export type ExecutionReport = z.infer<typeof ExecutionReportZ>;
