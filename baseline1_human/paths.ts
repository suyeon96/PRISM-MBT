/**
 * @xstate/graph 로 test path 생성.
 * 각 path = 초기 상태에서 reachable 상태까지의 이벤트 시퀀스.
 * 가드 기반 분기 (예: SUBMIT_TOKEN_INVALID 5회 후 locked) 를 모두 탐색하기 위해
 * getSimplePaths 와 추가 path enumeration 을 결합.
 */
import { getShortestPaths, getSimplePaths } from "@xstate/graph";
import { passwordResetMachine, type PREvent } from "./machine.ts";

const ALL_EVENTS: PREvent[] = [
  { type: "REQUEST_RESET" },
  { type: "SUBMIT_TOKEN_VALID" },
  { type: "SUBMIT_TOKEN_INVALID" },
  { type: "SUBMIT_TOKEN_EXPIRED" },
  { type: "SUBMIT_PASSWORD_VALID" },
  { type: "SUBMIT_PASSWORD_INVALID" },
  { type: "LOCK_TIMEOUT" },
];

export interface GeneratedPath {
  id: string;
  events: PREvent[];
  expectedFinalStateValue: string;
}

export function generatePaths(): GeneratedPath[] {
  const events = ALL_EVENTS;

  const shortest = getShortestPaths(passwordResetMachine, { events });
  const simple = getSimplePaths(passwordResetMachine, { events });
  const seen = new Set<string>();
  const out: GeneratedPath[] = [];
  // Simple paths 는 같은 state 재방문을 피하기 때문에 EXPIRED → idle, LOCK_TIMEOUT,
  // PASSWORD_INVALID, R8(중복 REQUEST_RESET) 같은 self-loop 성 path 를 놓친다.
  // 누락 transition 을 cover 하는 보조 path 를 명시적으로 추가한다.
  const supplementary: Array<{ events: PREvent[]; expected: string }> = [
    { events: [{ type: "REQUEST_RESET" }, { type: "SUBMIT_TOKEN_EXPIRED" }], expected: "idle" },
    {
      events: [
        { type: "REQUEST_RESET" },
        { type: "SUBMIT_TOKEN_VALID" },
        { type: "SUBMIT_PASSWORD_INVALID" },
      ],
      expected: "resetting",
    },
    {
      events: [
        { type: "REQUEST_RESET" },
        { type: "SUBMIT_TOKEN_INVALID" },
        { type: "SUBMIT_TOKEN_INVALID" },
        { type: "SUBMIT_TOKEN_INVALID" },
        { type: "SUBMIT_TOKEN_INVALID" },
        { type: "SUBMIT_TOKEN_INVALID" },
        { type: "LOCK_TIMEOUT" },
      ],
      expected: "idle",
    },
    { events: [{ type: "REQUEST_RESET" }, { type: "REQUEST_RESET" }], expected: "requested" },
    {
      events: [
        { type: "REQUEST_RESET" },
        { type: "SUBMIT_TOKEN_VALID" },
        { type: "REQUEST_RESET" },
      ],
      expected: "requested",
    },
  ];

  let i = 0;
  const KNOWN: ReadonlySet<string> = new Set(ALL_EVENTS.map((e) => e.type));
  for (const p of [...shortest, ...simple]) {
    const evs = p.steps
      .map((s) => s.event as PREvent)
      .filter((e) => KNOWN.has(e.type));
    if (evs.length === 0) continue; // xstate.init 단독 path 는 의미 없음
    const key = evs.map((e) => e.type).join("|") + "::" + String(p.state.value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `P${++i}`,
      events: evs,
      expectedFinalStateValue: String(p.state.value),
    });
  }
  for (const sup of supplementary) {
    const key = sup.events.map((e) => e.type).join("|") + "::" + sup.expected;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `P${++i}`, events: sup.events, expectedFinalStateValue: sup.expected });
  }
  return out;
}

export const ABSTRACT_EVENTS = ALL_EVENTS;
