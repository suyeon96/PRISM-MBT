/**
 * B2/B3 system prompt. spec 자체를 system 에 넣어 prompt caching 으로 5회 반복 호출 비용 절감.
 *
 * NOTE: 이 파일의 SPEC_TEXT 와 baseline{2,3}System 은 experiments/baselines/b2/b3 의
 * 실험용 도구다 (password-reset 실험에 묶여 있음). PRISM 의 정식 entry point 는
 * prism/src/agents/{parse,refine}.ts — 그쪽은 DomainProfile.specPath 를 통해 도메인-agnostic 하게 동작.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
// default = password-reset (B2/B3 실험용). 다른 도메인은 AGENT_SPEC_PATH 로 override.
const DEFAULT_SPEC_PATH = resolve(__dirname, "../../../experiments/domains/password-reset/spec.md");
export const SPEC_TEXT = readFileSync(process.env.AGENT_SPEC_PATH ?? DEFAULT_SPEC_PATH, "utf-8");

const FSM_SCHEMA = `
{
  "states": string[],                       // distinct state names (use lowerCamelCase)
  "events": string[],                       // distinct event names (use UPPER_SNAKE_CASE)
  "transitions": [
    {
      "from": string,
      "event": string,
      "to": string,
      "guard": string | null               // English description if branching
    }
  ],
  "ambiguities": [
    {
      "requirement_id": string,             // e.g. "R2"
      "phrase": string,                     // the ambiguous phrase from the spec
      "kind": "missing_quantification" | "underspecified_criteria" | "missing_case",
      "question": string                    // clarification you would ask the PM
    }
  ]
}`.trim();

const B3_EXTRA_SCHEMA = `
,
  "test_paths": [
    {
      "id": string,                         // e.g. "T1"
      "events": string[],                   // ordered list of event names (matching "events" above)
      "expected_final_state": string        // one of "states" above
    }
  ]`.trim();

export function baseline2System(): string {
  return `
You are a senior software requirements engineer. Given a natural-language requirements document, produce a strict Finite State Machine (FSM) model.

OUTPUT a single JSON object with EXACTLY this schema (no markdown fences, no commentary):
${FSM_SCHEMA}

Guidelines:
- Cover ALL behaviors implied by the spec: success paths, error paths, retries, timeouts, lockouts, and refresh-on-new-request.
- For numeric thresholds the spec leaves unspecified (TTL, retry count, lock duration, password policy), DO NOT invent values — list them under "ambiguities".
- Pay attention to interactions across requirements (e.g. R8's "previous token invalidated" when a new request arrives during reset).
- Be exhaustive on transitions: every (from, event) pair the user could trigger in each state.

REQUIREMENTS DOCUMENT:
"""
${SPEC_TEXT}
"""
`.trim();
}

export function baseline3System(): string {
  const schema = FSM_SCHEMA.replace(/}$/, B3_EXTRA_SCHEMA + "\n}");
  return `
You are a senior software requirements engineer AND a test designer. Given a natural-language requirements document, produce:
  (1) a strict FSM model, AND
  (2) a set of test paths that cover every transition at least once.

OUTPUT a single JSON object with EXACTLY this schema (no markdown fences, no commentary):
${schema}

Guidelines:
- FSM rules same as above (use lowerCamelCase states, UPPER_SNAKE_CASE events, list ambiguities, do not invent thresholds).
- TEST PATHS:
   * Every transition you declared MUST appear in at least one test_path.
   * Include negative/edge paths: token expiry, max-fail lockout, refresh-during-reset, weak-password rejection.
   * Each path starts from the initial state. "events" lists ONLY events you declared. "expected_final_state" is the state you reach after the last event.

REQUIREMENTS DOCUMENT:
"""
${SPEC_TEXT}
"""
`.trim();
}

export const B2_USER = "Output the JSON now.";
export const B3_USER = "Output the JSON now.";
