/**
 * Baseline 3b — Vibe coding.
 * LLM 이 spec 으로부터 **TypeScript SUT module 을 직접** 생성. FSM/테스트 없음.
 * "NL → Code 직접" 의 reliability baseline.
 *
 * 평가:
 *   1. LLM 이 만든 reduce(state, event) 코드를 격리 실행
 *   2. B1 ground-truth test paths 를 vibe 코드에 적용
 *   3. expected vs actual mismatch = vibe 코드의 spec 미준수률
 */
import { z } from "zod";
import { callLLMForJson, type SupportedModel } from "../../../prism/src/llm/client.ts";
import { SPEC_TEXT } from "../../../prism/src/llm/prompts.ts";

export const B3bOutputZ = z.object({
  reasoning: z.string().optional(),
  sut_module_code: z.string(),                  // TypeScript: export function reduce(state, event) {...}
  initial_state_code: z.string().optional(),    // optional: export function initial() {...}
  ambiguities: z
    .array(
      z.object({
        requirement_id: z.string(),
        phrase: z.string(),
        kind: z.string(),
        question: z.string(),
      }),
    )
    .default([]),
});

export type B3bOutput = z.infer<typeof B3bOutputZ>;

const SYSTEM = `
You are a senior TypeScript engineer. Given a NL spec for a password reset system, implement it directly in TypeScript. No FSM, no formal model.

The SUT must export a pure-function reducer compatible with our test harness:

    export type Status = "idle" | "requested" | "resetting" | "locked" | "done";
    export interface SUTState {
      status: Status;
      failCount: number;
      tokenIssuedAt: number | null;
      lockUntil: number | null;
      storedPassword: string | null;
    }
    export type SUTEvent =
      | { type: "REQUEST_RESET"; now: number }
      | { type: "SUBMIT_TOKEN"; token: "valid" | "invalid"; now: number }
      | { type: "SUBMIT_PASSWORD"; password: string; now: number }
      | { type: "TICK"; now: number };
    export const POLICY = { TOKEN_TTL_MS: 15*60*1000, MAX_FAIL: 5, LOCK_MS: 30*60*1000 };
    export function initial(): SUTState { ... }
    export function reduce(state: SUTState, event: SUTEvent): SUTState { ... }

OUTPUT JSON schema (single object, no markdown fences):
{
  "reasoning": "1-2 sentence summary of approach (optional)",
  "sut_module_code": "// TypeScript module source — exports above. Self-contained.\\nexport type Status = ...",
  "ambiguities": [{"requirement_id": "R2", "phrase": "...", "kind": "...", "question": "..."}]
}

Guidelines:
- Implement ALL behaviors: token issuance, expiry, retry counter + lockout, lockout auto-release, password policy, R8 refresh.
- For ambiguous thresholds (TTL, retry count, lock duration, password policy), use the constants in POLICY above and a sensible password policy.
- Make reduce a pure function: take state + event, return new state. No external IO.
- Use ONLY plain TypeScript — no imports. The module must be evaluatable as-is.

REQUIREMENTS DOCUMENT:
"""
${SPEC_TEXT}
"""
`.trim();

export async function runBaseline3b(model: SupportedModel) {
  const result = await callLLMForJson<unknown>({
    model,
    system: SYSTEM,
    user: "Output the JSON now.",
    max_tokens: 8192,
  });
  const validated = B3bOutputZ.parse(result.parsed);
  return { ...result, parsed: validated };
}
