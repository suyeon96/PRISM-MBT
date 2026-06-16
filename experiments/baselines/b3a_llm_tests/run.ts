/**
 * Baseline 3a — LLM 이 spec 으로부터 **테스트 시나리오를 직접** 생성. FSM/MBT 단계 없음.
 * "중간 표현 없이 NL → Test 직접 변환" 의 reliability baseline.
 */
import { z } from "zod";
import { callLLMForJson, type SupportedModel } from "../../../prism/src/llm/client.ts";
import { SPEC_TEXT } from "../../../prism/src/llm/prompts.ts";

export const B3aOutputZ = z.object({
  test_paths: z.array(
    z.object({
      id: z.string(),
      events: z.array(z.string()),
      expected_final_state: z.string(),
      rationale: z.string(),
    }),
  ),
  ambiguities: z
    .array(
      z.object({
        requirement_id: z.string(),
        phrase: z.string(),
        kind: z.string(), // LLM 이 enum 외 값 만들기도 함 — 분류는 후처리
        question: z.string(),
      }),
    )
    .default([]),
});

export type B3aOutput = z.infer<typeof B3aOutputZ>;

const SYSTEM = `
You are a senior test designer. Given a natural-language requirements document for a password reset system, design exhaustive test scenarios. No intermediate FSM — output paths directly.

OUTPUT JSON schema (single object, no markdown fences):
{
  "test_paths": [
    {
      "id": "T1",
      "events": ["REQUEST_RESET", "SUBMIT_TOKEN_VALID", ...],   // sequence of user/system events
      "expected_final_state": "done",
      "rationale": "covers happy path"
    }
  ],
  "ambiguities": [
    {"requirement_id": "R2", "phrase": "...", "kind": "missing_quantification|underspecified_criteria|missing_case", "question": "..."}
  ]
}

Guidelines:
- Cover happy paths, error paths, retries, timeouts, lockouts, and refresh-during-reset.
- Use UPPER_SNAKE_CASE event names. Be exhaustive on negative cases.
- For numeric thresholds the spec leaves unspecified (TTL, retry count, lock duration, password policy), DO NOT invent — list under "ambiguities".

REQUIREMENTS DOCUMENT:
"""
${SPEC_TEXT}
"""
`.trim();

export async function runBaseline3a(model: SupportedModel) {
  const result = await callLLMForJson<unknown>({
    model,
    system: SYSTEM,
    user: "Output the JSON now.",
    max_tokens: 8192,
  });
  const validated = B3aOutputZ.parse(result.parsed);
  return { ...result, parsed: validated };
}
