/**
 * Agent 1 — Requirement Analyzer.
 * spec (NL text) → 구조화된 requirements + ambiguity list + 가정값.
 *
 * LLM 호출. 자체 ambiguity detection 은 M2 의 B2 prompt 보다 살짝 더 적극적
 * (resolved_assumptions 까지 만들도록 요청).
 */
import { callLLMForJson, type SupportedModel } from "../llm/client.ts";
import { SPEC_TEXT } from "../llm/prompts.ts";
import { SpecAnalysisZ, type SpecAnalysis } from "./types.ts";

export interface ParseOptions {
  /** spec 본문 텍스트. 미지정 시 prompts.SPEC_TEXT (env 또는 default = password-reset) 로 fallback. */
  specText?: string;
}

const SYSTEM = `
You are a senior software requirements engineer.

Task: take a natural-language requirements document and (a) split it into individual atomic requirements with stable IDs, (b) list ambiguities that block FSM design, (c) for each ambiguity propose a default *assumption* a reviewer can confirm or override.

OUTPUT JSON schema (single object, no markdown fences):
{
  "requirements": [{"id": "R1", "text": "..." }, ...],
  "ambiguities": [{"requirement_id": "R2", "phrase": "...", "kind": "missing_quantification|underspecified_criteria|missing_case", "question": "..." }],
  "resolved_assumptions": [{"ambiguity_id": "AMB-1 (or our generated id)", "assumption": "TTL = 15 min"}]
}

Rules:
- Use stable IDs already present in the doc (R1, R2 ...) when possible.
- Be conservative on assumptions — flag *missing_case* explicitly when the spec is silent (e.g. nonexistent email).
- Do NOT invent state/event names here — that is the next agent's job.
`.trim();

export async function runRequirementAnalyzer(
  model: SupportedModel = "claude-opus-4-7",
  options: ParseOptions = {},
): Promise<{ analysis: SpecAnalysis; raw: string; cost_usd: number }> {
  const specText = options.specText ?? SPEC_TEXT;
  const out = await callLLMForJson<unknown>({
    model,
    system: SYSTEM + '\n\nREQUIREMENTS DOCUMENT:\n"""\n' + specText + '\n"""',
    user: "Output the JSON now.",
    max_tokens: 4096,
  });
  const analysis = SpecAnalysisZ.parse(out.parsed);
  return { analysis, raw: out.raw, cost_usd: out.estimated_cost_usd };
}
