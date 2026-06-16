/**
 * emit.ts 동작 테스트.
 *
 * 각 테스트는 FDD_PIPELINE_ROOT 를 임시 디렉토리로 override 해서 격리한다.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  SpecAnalysisZ,
  FSMCandidateZ,
  TestPlanZ,
  ExecutionReportZ,
  ManifestZ,
  type Manifest,
} from "./schema.ts";
import { emitStage, emitFsmAttempt, emitFsmMeta, emitEvidence, sha12 } from "./emit.ts";
import type { FSMCandidate, SpecAnalysis, TestPlan, ExecutionReport } from "../../agents/types.ts";

let tmpRoot: string;
const FEATURE = "trial/subject/enroll";
const FSM_SOURCE = "specs/trial/subject/enroll.machine.yaml";
const FSM_SOURCE_HASH = "abc123def456";

function loadManifest(): Manifest {
  const path = join(tmpRoot, FEATURE, "manifest.json");
  return ManifestZ.parse(JSON.parse(readFileSync(path, "utf8")));
}

const sampleAnalysis: SpecAnalysis = {
  requirements: [{ id: "R1", text: "사용자는 비밀번호를 재설정할 수 있다" }],
  ambiguities: [],
  resolved_assumptions: [],
};

const sampleFsm: FSMCandidate = {
  states: ["idle", "tokenSent", "verified"],
  events: ["REQUEST_RESET", "SUBMIT_TOKEN"],
  initial: "idle",
  finals: ["verified"],
  transitions: [
    { from: "idle", event: "REQUEST_RESET", to: "tokenSent", guard: null, satisfies_requirements: ["R1"] },
    { from: "tokenSent", event: "SUBMIT_TOKEN", to: "verified", guard: null, satisfies_requirements: ["R1"] },
  ],
};

const samplePlan: TestPlan = {
  paths: [{ id: "p1", events: ["REQUEST_RESET", "SUBMIT_TOKEN"], expected_final_state: "verified", rationale: "happy path" }],
  coverage_summary: { states_covered: ["idle", "tokenSent", "verified"], transitions_covered: ["idle→tokenSent", "tokenSent→verified"], transitions_total: 2, coverage_ratio: 1.0 },
};

const sampleExec: ExecutionReport = {
  results: [{ path_id: "p1", events: ["REQUEST_RESET", "SUBMIT_TOKEN"], expected_final_state: "verified", actual_final_state: "verified", match: true, trace: ["idle", "tokenSent", "verified"], hypothesized_defect: null }],
  defects_detected: [],
  pass_rate: 1.0,
};

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "fdd-pipeline-test-"));
  process.env.FDD_PIPELINE_ROOT = tmpRoot;
});

afterEach(() => {
  delete process.env.FDD_PIPELINE_ROOT;
  rmSync(tmpRoot, { recursive: true, force: true });
});

describe("emitStage", () => {
  it("writes the stage JSON and initializes manifest on first call", () => {
    const { written, manifest_path } = emitStage({
      feature: FEATURE,
      fsm_source: FSM_SOURCE,
      fsm_source_hash: FSM_SOURCE_HASH,
      mode: "BE-only",
      stage: "1_analysis",
      schema: SpecAnalysisZ,
      data: sampleAnalysis,
      command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "Analyze the spec.", cost_usd: 0.012 },
    });

    expect(existsSync(written[0])).toBe(true);
    expect(existsSync(manifest_path)).toBe(true);

    const m = loadManifest();
    expect(m.feature).toBe(FEATURE);
    expect(m.mode).toBe("BE-only");
    expect(m.stages["1_analysis"]?.model).toBe("claude-opus-4-7");
    expect(m.stages["1_analysis"]?.temperature).toBe(0.3);
    expect(m.stages["1_analysis"]?.cost_usd).toBe(0.012);
    expect(m.total_cost_usd).toBeCloseTo(0.012, 6);
  });

  it("accumulates multiple stages and recomputes total_cost_usd", () => {
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "1_analysis", schema: SpecAnalysisZ, data: sampleAnalysis, command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "p1", cost_usd: 0.01 },
    });
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "2_fsm", schema: FSMCandidateZ, data: sampleFsm, command: "/fdd:plan:spec",
      attempts: 2,
      llm: { model: "claude-opus-4-7", temperature: 0, system_prompt: "p2", cost_usd: 0.03 },
    });
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "3_test_plan", schema: TestPlanZ, data: samplePlan, command: "/fdd:gen:scenario",
    });

    const m = loadManifest();
    expect(Object.keys(m.stages).sort()).toEqual(["1_analysis", "2_fsm", "3_test_plan"]);
    expect(m.stages["2_fsm"]?.attempts).toBe(2);
    expect(m.stages["3_test_plan"]?.model).toBeNull();
    expect(m.stages["3_test_plan"]?.cost_usd).toBe(0);
    expect(m.total_cost_usd).toBeCloseTo(0.04, 6);
  });

  it("dedups system prompts by content hash", () => {
    const sharedPrompt = "shared system prompt body";

    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "1_analysis", schema: SpecAnalysisZ, data: sampleAnalysis, command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: sharedPrompt, cost_usd: 0.01 },
    });
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "2_fsm", schema: FSMCandidateZ, data: sampleFsm, command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0, system_prompt: sharedPrompt, cost_usd: 0.02 },
    });

    const promptsDir = join(tmpRoot, FEATURE, "prompts");
    const files = readdirSync(promptsDir);
    expect(files).toHaveLength(1);
    expect(files[0]).toBe(`${sha12(sharedPrompt)}.txt`);

    const m = loadManifest();
    expect(m.stages["1_analysis"]?.system_prompt_hash).toBe(sha12(sharedPrompt));
    expect(m.stages["2_fsm"]?.system_prompt_hash).toBe(sha12(sharedPrompt));
  });

  it("records algorithmic stage with null LLM fields", () => {
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "3_test_plan", schema: TestPlanZ, data: samplePlan, command: "/fdd:gen:scenario",
    });

    const m = loadManifest();
    const s = m.stages["3_test_plan"]!;
    expect(s.model).toBeNull();
    expect(s.temperature).toBeNull();
    expect(s.system_prompt_hash).toBeNull();
    expect(s.cost_usd).toBe(0);
    expect(s.attempts).toBe(1);
  });

  it("throws when schema validation fails", () => {
    expect(() =>
      emitStage({
        feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
        stage: "1_analysis", schema: SpecAnalysisZ,
        data: { requirements: "not an array" } as unknown as SpecAnalysis,
        command: "/fdd:plan:spec",
      }),
    ).toThrow();
  });
});

describe("emitFsmAttempt", () => {
  it("writes attempt files without touching manifest", () => {
    emitFsmAttempt({ feature: FEATURE, attempt: 1, fsm: sampleFsm, reasons: ["state 'orphan' unreachable"] });
    emitFsmAttempt({ feature: FEATURE, attempt: 2, fsm: sampleFsm, reasons: [] });

    const attemptsDir = join(tmpRoot, FEATURE, "2_attempts");
    expect(readdirSync(attemptsDir).sort()).toEqual(["attempt1.json", "attempt2.json"]);

    const attempt1 = JSON.parse(readFileSync(join(attemptsDir, "attempt1.json"), "utf8"));
    expect(attempt1.reasons).toEqual(["state 'orphan' unreachable"]);

    expect(existsSync(join(tmpRoot, FEATURE, "manifest.json"))).toBe(false);
  });

  it("rejects non-positive or non-integer attempt numbers", () => {
    expect(() => emitFsmAttempt({ feature: FEATURE, attempt: 0, fsm: sampleFsm, reasons: [] })).toThrow();
    expect(() => emitFsmAttempt({ feature: FEATURE, attempt: 1.5, fsm: sampleFsm, reasons: [] })).toThrow();
  });

  it("supports the saga abort case — attempts on disk, no 2_fsm stage in manifest", () => {
    emitFsmAttempt({ feature: FEATURE, attempt: 1, fsm: sampleFsm, reasons: ["fail-1"] });
    emitFsmAttempt({ feature: FEATURE, attempt: 2, fsm: sampleFsm, reasons: ["fail-2"] });
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "1_analysis", schema: SpecAnalysisZ, data: sampleAnalysis, command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "p", cost_usd: 0.01 },
    });

    const m = loadManifest();
    expect(m.stages["1_analysis"]).toBeDefined();
    expect(m.stages["2_fsm"]).toBeUndefined();
    expect(readdirSync(join(tmpRoot, FEATURE, "2_attempts"))).toHaveLength(2);
  });
});

describe("emitFsmMeta", () => {
  it("writes 2_fsm_meta.json as sidecar, no manifest entry", () => {
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
      stage: "2_fsm", schema: FSMCandidateZ, data: sampleFsm, command: "/fdd:plan:spec",
      llm: { model: "claude-opus-4-7", temperature: 0, system_prompt: "p", cost_usd: 0.02 },
    });
    emitFsmMeta({
      feature: FEATURE,
      meta: {
        stories: [{ id: "s1", actor: "Researcher", action: "피험자를 등록한다" }],
        api: ["POST /api/subjects"],
        actors: ["Researcher"],
      },
    });

    const metaPath = join(tmpRoot, FEATURE, "2_fsm_meta.json");
    const parsed = JSON.parse(readFileSync(metaPath, "utf8"));
    expect(parsed.stories).toHaveLength(1);
    expect(parsed.actors).toEqual(["Researcher"]);

    const m = loadManifest();
    expect(Object.keys(m.stages)).toEqual(["2_fsm"]);
  });

  it("throws when meta schema is violated", () => {
    expect(() =>
      emitFsmMeta({
        feature: FEATURE,
        meta: { stories: "not an array" } as unknown as Parameters<typeof emitFsmMeta>[0]["meta"],
      }),
    ).toThrow();
  });
});

describe("emitEvidence", () => {
  it("writes 5_traceability.md and adds 5_evidence stage entry", () => {
    emitStage({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "FE+BE",
      stage: "4a_be_execution", schema: ExecutionReportZ, data: sampleExec, command: "/fdd:gen:be",
    });

    emitEvidence({
      feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "FE+BE",
      markdown: "# Traceability\n\n- R1 → idle→tokenSent → p1 ✅",
      command: "/fdd:eval",
    });

    const mdPath = join(tmpRoot, FEATURE, "5_traceability.md");
    expect(readFileSync(mdPath, "utf8")).toContain("R1 → idle→tokenSent");

    const m = loadManifest();
    expect(m.stages["5_evidence"]?.command).toBe("/fdd:eval");
    expect(m.stages["5_evidence"]?.model).toBeNull();
    expect(m.stages["5_evidence"]?.cost_usd).toBe(0);
  });
});

describe("FDD_PIPELINE_ROOT override", () => {
  it("honors the env var at call time, not at import time", () => {
    const altRoot = mkdtempSync(join(tmpdir(), "fdd-pipeline-alt-"));
    try {
      process.env.FDD_PIPELINE_ROOT = altRoot;
      emitStage({
        feature: FEATURE, fsm_source: FSM_SOURCE, fsm_source_hash: FSM_SOURCE_HASH, mode: "BE-only",
        stage: "1_analysis", schema: SpecAnalysisZ, data: sampleAnalysis, command: "/fdd:plan:spec",
        llm: { model: "claude-opus-4-7", temperature: 0.3, system_prompt: "p", cost_usd: 0.01 },
      });
      expect(existsSync(join(altRoot, FEATURE, "manifest.json"))).toBe(true);
      expect(existsSync(join(tmpRoot, FEATURE, "manifest.json"))).toBe(false);
    } finally {
      rmSync(altRoot, { recursive: true, force: true });
    }
  });
});
