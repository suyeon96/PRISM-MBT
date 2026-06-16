/**
 * Baseline1 — 사람(연구자)이 직접 작성한 reference FSM.
 * 평가 시 ground-truth (model_completeness, transition_omission 의 분모) 로 사용.
 *
 * 사람의 정책 결정 (spec 의 ambiguity 해소):
 *   AMB-1 (TTL):       15분
 *   AMB-2 (MAX_FAIL):  5회
 *   AMB-3 (LOCK):      30분
 *   AMB-4 (비번 정책): 길이>=8 && 숫자 포함 && 대문자 포함
 *   AMB-5 (없는 이메일): 조용히 success (보안상)
 *   AMB-6 (resetting 중 새 요청): 진행중 무효화, 새 토큰 발급으로 requested 복귀
 */
import { createMachine, assign } from "xstate";

export interface PRContext {
  failCount: number;
}

export type PREvent =
  | { type: "REQUEST_RESET" }
  | { type: "SUBMIT_TOKEN_VALID" }
  | { type: "SUBMIT_TOKEN_INVALID" }
  | { type: "SUBMIT_TOKEN_EXPIRED" }
  | { type: "SUBMIT_PASSWORD_VALID" }
  | { type: "SUBMIT_PASSWORD_INVALID" }
  | { type: "LOCK_TIMEOUT" };

export const passwordResetMachine = createMachine({
  id: "passwordReset",
  initial: "idle",
  types: {} as {
    context: PRContext;
    events: PREvent;
  },
  context: { failCount: 0 },
  states: {
    idle: {
      on: {
        REQUEST_RESET: { target: "requested", actions: assign({ failCount: 0 }) },
      },
    },
    requested: {
      on: {
        SUBMIT_TOKEN_VALID: { target: "resetting", actions: assign({ failCount: 0 }) },
        SUBMIT_TOKEN_INVALID: [
          {
            guard: ({ context }) => context.failCount + 1 >= 5,
            target: "locked",
            actions: assign({ failCount: ({ context }) => context.failCount + 1 }),
          },
          {
            target: "requested",
            actions: assign({ failCount: ({ context }) => context.failCount + 1 }),
          },
        ],
        SUBMIT_TOKEN_EXPIRED: { target: "idle", actions: assign({ failCount: 0 }) },
        REQUEST_RESET: { target: "requested", actions: assign({ failCount: 0 }) },
      },
    },
    resetting: {
      on: {
        SUBMIT_PASSWORD_VALID: "done",
        SUBMIT_PASSWORD_INVALID: "resetting",
        REQUEST_RESET: { target: "requested", actions: assign({ failCount: 0 }) },
      },
    },
    locked: {
      on: {
        LOCK_TIMEOUT: { target: "idle", actions: assign({ failCount: 0 }) },
      },
    },
    done: { type: "final" },
  },
});

/** 정규화된 표현. evaluation/metrics 가 set diff 용으로 사용. */
export function normalize(machine = passwordResetMachine) {
  const states = new Set<string>();
  const transitions = new Set<string>(); // "from -- event --> to"
  const def = machine.config;
  const stateNames = Object.keys(def.states ?? {});
  for (const s of stateNames) states.add(s);
  for (const s of stateNames) {
    const node = def.states![s] as { on?: Record<string, unknown> };
    const on = node.on ?? {};
    for (const ev of Object.keys(on)) {
      const handler = on[ev];
      const targets: string[] = [];
      const arr = Array.isArray(handler) ? handler : [handler];
      for (const h of arr) {
        if (typeof h === "string") targets.push(h);
        else if (h && typeof h === "object" && "target" in h) {
          const t = (h as { target?: string }).target;
          if (t) targets.push(t);
        }
      }
      // 가드 분기로 여러 target 이 있을 수 있음 — 모두 enroll
      for (const t of targets) transitions.add(`${s} -- ${ev} --> ${t}`);
      if (targets.length === 0) transitions.add(`${s} -- ${ev} --> ${s}`);
    }
  }
  return { states, transitions };
}
