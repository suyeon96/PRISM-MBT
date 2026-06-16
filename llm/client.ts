/**
 * Anthropic LLM 호출 래퍼.
 * - .env 의 ANTHROPIC_API_KEY 자동 로드
 * - prompt caching 활성 (spec/system 부분은 캐시 재사용)
 * - JSON 응답 강제: prefill assistant 의 첫 문자를 "{" 로
 * - 모델별 가격 추정으로 비용 트래킹
 */
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";

export type SupportedModel = "claude-opus-4-7" | "claude-sonnet-4-6";

const client = new Anthropic();

// Approximate $/1M tokens (input/output). 발표 예산 계산용.
const PRICING: Record<SupportedModel, { in: number; out: number }> = {
  "claude-opus-4-7": { in: 15, out: 75 },
  "claude-sonnet-4-6": { in: 3, out: 15 },
};

export interface CallParams {
  model: SupportedModel;
  system: string; // cached
  user: string;
  temperature?: number;
  max_tokens?: number;
}

export interface CallResult<T> {
  parsed: T;
  raw: string;
  usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number };
  estimated_cost_usd: number;
}

export async function callLLMForJson<T>(p: CallParams): Promise<CallResult<T>> {
  // claude-opus-4-7+ / sonnet-4-6+ 모두 temperature 옵션 제거. sonnet 은 assistant prefill 미지원.
  // 강한 JSON-only instruction 으로 대체.
  const msg = await client.messages.create({
    model: p.model,
    max_tokens: p.max_tokens ?? 4096,
    system: [
      {
        type: "text",
        text:
          p.system +
          '\n\nIMPORTANT: Your entire response MUST be a single valid JSON object starting with "{" and ending with "}". Do NOT wrap it in markdown code fences. Do NOT include any prose before or after the JSON.',
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: p.user }],
  });

  const textBlock = msg.content.find((c) => c.type === "text") as
    | { type: "text"; text: string }
    | undefined;
  if (!textBlock) throw new Error(`No text in LLM response (model=${p.model})`);
  let raw = textBlock.text;
  // 가장 바깥 { ... } 만 추출
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) raw = m[0];

  let parsed: T;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new Error(`LLM did not return valid JSON.\nraw:\n${raw}\nerror: ${e}`);
  }

  const inT = msg.usage.input_tokens;
  const outT = msg.usage.output_tokens;
  const cacheRead = (msg.usage as unknown as { cache_read_input_tokens?: number })
    .cache_read_input_tokens ?? 0;
  const pricing = PRICING[p.model];
  const cost = ((inT - cacheRead) * pricing.in + cacheRead * pricing.in * 0.1 + outT * pricing.out) / 1_000_000;
  return {
    parsed,
    raw,
    usage: { input_tokens: inT, output_tokens: outT, cache_read_input_tokens: cacheRead },
    estimated_cost_usd: cost,
  };
}
