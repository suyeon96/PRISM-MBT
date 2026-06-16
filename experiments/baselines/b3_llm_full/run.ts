/**
 * Baseline3 — LLM 이 spec 으로부터 FSM + test paths 생성.
 * (코드 생성은 본 발표 scope 외 — 향후 연구과제)
 */
import { callLLMForJson, type SupportedModel } from "../../../prism/src/llm/client.ts";
import { B3_USER, baseline3System } from "../../../prism/src/llm/prompts.ts";
import { B3OutputZ, type B3Output } from "../../../prism/src/llm/schema.ts";

export async function runBaseline3(model: SupportedModel) {
  const result = await callLLMForJson<unknown>({
    model,
    system: baseline3System(),
    user: B3_USER,
    temperature: 0,
    max_tokens: 6144,
  });
  const validated: B3Output = B3OutputZ.parse(result.parsed);
  return { ...result, parsed: validated };
}
