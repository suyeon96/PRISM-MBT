/**
 * Baseline2 — LLM 이 spec 으로부터 FSM 만 생성. (no test paths, no code)
 */
import { callLLMForJson, type SupportedModel } from "../../../prism/src/llm/client.ts";
import { B2_USER, baseline2System } from "../../../prism/src/llm/prompts.ts";
import { B2OutputZ, type B2Output } from "../../../prism/src/llm/schema.ts";

export async function runBaseline2(model: SupportedModel) {
  const result = await callLLMForJson<unknown>({
    model,
    system: baseline2System(),
    user: B2_USER,
    temperature: 0,
    max_tokens: 4096,
  });
  const validated: B2Output = B2OutputZ.parse(result.parsed);
  return { ...result, parsed: validated };
}
