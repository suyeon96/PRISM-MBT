/**
 * Agent 2 — FSM Generator.
 * SpecAnalysis → FSMCandidate.
 *
 * Orchestrator 가 검증 후 실패하면 `previous_attempt + reasons` 를 prompt 에 넣어 재호출
 * → SagaLLM 스타일 compensation.
 */
import { callLLMForJson, type SupportedModel } from "../llm/client.ts";
import { FSMCandidateZ, type FSMCandidate, type SpecAnalysis } from "./types.ts";

const SYSTEM_BASE = `
You are an FSM design expert.

Task: convert structured requirements into a finite state machine that can be validated by a model-based testing harness. Each transition must reference the requirement IDs it satisfies (so we can build traceability later).

OUTPUT JSON schema (single object, no markdown fences):
{
  "states": string[],
  "events": string[],
  "initial": string,
  "finals": string[],
  "transitions": [
    {"from": string, "event": string, "to": string, "guard": string|null, "satisfies_requirements": ["R1", "R8", ...]}
  ]
}

Hard rules:
- Every state appears in either "initial", "finals", or as the "to"/"from" of some transition.
- Every event appears in at least one transition.
- "initial" ∈ states.
- All "finals" ⊆ states.
- Use lowerCamelCase for states, UPPER_SNAKE_CASE for events.
- Cover negative paths exhaustively — every guarded transition should have a corresponding failure/timeout/cumulative branch represented in the FSM, not just the happy path.
- If SUT_EVENT_HINTS is provided below, your "events" set MUST be expressible in that vocabulary. Prefer the exact event names listed there over inventing synonyms — vocabulary mismatch with the SUT will make every test path drop silently.
`.trim();

export interface RefineOptions {
  sutEventHints?: string;
}

function buildSystem(
  analysis: SpecAnalysis,
  options: RefineOptions,
  retry?: { previous: FSMCandidate; reasons: string[] },
): string {
  const reqStr = analysis.requirements.map((r) => `${r.id}: ${r.text}`).join("\n");
  const ambStr = analysis.ambiguities
    .map((a) => `- (${a.requirement_id}) ${a.phrase} — assumption: ${
      analysis.resolved_assumptions.find((x) => x.ambiguity_id.includes(a.requirement_id))?.assumption ?? "(none)"
    }`)
    .join("\n");
  const hintsStr = options.sutEventHints
    ? `\n\nSUT_EVENT_HINTS (the FSM must align with this vocabulary):\n${options.sutEventHints}`
    : "";
  const retryStr = retry
    ? `\n\nPREVIOUS ATTEMPT FAILED VALIDATION:\n${JSON.stringify(retry.previous, null, 2)}\n\nFAILURE REASONS:\n${retry.reasons.map((r) => "- " + r).join("\n")}\n\nProduce a corrected FSM that addresses every reason.`
    : "";
  return `${SYSTEM_BASE}\n\nREQUIREMENTS:\n${reqStr}\n\nAMBIGUITY ASSUMPTIONS:\n${ambStr}${hintsStr}${retryStr}`;
}

export async function runFSMGenerator(
  analysis: SpecAnalysis,
  model: SupportedModel = "claude-opus-4-7",
  retry?: { previous: FSMCandidate; reasons: string[] },
  options: RefineOptions = {},
): Promise<{ fsm: FSMCandidate; raw: string; cost_usd: number }> {
  const out = await callLLMForJson<unknown>({
    model,
    system: buildSystem(analysis, options, retry),
    user: "Output the JSON now.",
    max_tokens: 4096,
  });
  const fsm = FSMCandidateZ.parse(out.parsed);
  return { fsm, raw: out.raw, cost_usd: out.estimated_cost_usd };
}

/**
 * 검증기 — orchestrator 가 결과 받자마자 호출.
 * @returns reasons (빈 배열이면 통과)
 */
export function validateFSM(fsm: FSMCandidate): string[] {
  const reasons: string[] = [];
  const states = new Set(fsm.states);
  if (!states.has(fsm.initial)) reasons.push(`initial "${fsm.initial}" is not in states`);
  for (const f of fsm.finals) if (!states.has(f)) reasons.push(`final "${f}" is not in states`);
  const eventsUsed = new Set<string>();
  const reachable = new Set<string>([fsm.initial]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const t of fsm.transitions) {
      if (reachable.has(t.from) && !reachable.has(t.to)) {
        reachable.add(t.to);
        changed = true;
      }
      eventsUsed.add(t.event);
    }
  }
  for (const s of fsm.states) {
    if (!reachable.has(s)) reasons.push(`state "${s}" is unreachable from initial`);
  }
  for (const e of fsm.events) {
    if (!eventsUsed.has(e)) reasons.push(`event "${e}" declared but never used in a transition`);
  }
  for (const t of fsm.transitions) {
    if (!states.has(t.from)) reasons.push(`transition.from "${t.from}" not in states`);
    if (!states.has(t.to)) reasons.push(`transition.to "${t.to}" not in states`);
    if (!fsm.events.includes(t.event)) reasons.push(`transition.event "${t.event}" not in events`);
  }
  return reasons;
}
