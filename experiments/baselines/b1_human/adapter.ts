/**
 * Adapter — 추상 FSM 이벤트 → 구체 SUT 이벤트.
 * "어떤 비밀번호로 invalid 를 트리거할 것인가" 같은 결정은 여기서 한다.
 * Adapter 자체는 reference 정책에 따라 작성됨 (사람이 ambiguity 해소한 결과).
 */
import { POLICY, reduce, type SUTEvent, type SUTState } from "../../domains/password-reset/sut.ts";
import type { PREvent } from "./machine.ts";

const VALID_PASSWORD = "Password1"; // 길이 8, 숫자, 대문자 → 통과
const INVALID_PASSWORD = "password1"; // 대문자 없음 → reject (정답 정책 기준)

export interface AdapterClock {
  now: number;
}

export function adapt(
  state: SUTState,
  event: PREvent,
  clock: AdapterClock,
): { sutEvent: SUTEvent; advanceMs: number } {
  switch (event.type) {
    case "REQUEST_RESET":
      return { sutEvent: { type: "REQUEST_RESET", now: clock.now }, advanceMs: 1_000 };
    case "SUBMIT_TOKEN_VALID":
      // 토큰 발급 직후 (TTL 안쪽) 정상 입력
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: clock.now }, advanceMs: 1_000 };
    case "SUBMIT_TOKEN_INVALID":
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "invalid", now: clock.now }, advanceMs: 1_000 };
    case "SUBMIT_TOKEN_EXPIRED": {
      // 토큰이 발급된 시점부터 TTL+1ms 후에 valid 토큰을 제출 — 정상 정책이면 idle 로 떨어져야 함
      const issuedAt = state.tokenIssuedAt ?? clock.now;
      const expiredNow = issuedAt + POLICY.TOKEN_TTL_MS + 1;
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: expiredNow }, advanceMs: POLICY.TOKEN_TTL_MS + 2 };
    }
    case "SUBMIT_PASSWORD_VALID":
      return {
        sutEvent: { type: "SUBMIT_PASSWORD", password: VALID_PASSWORD, now: clock.now },
        advanceMs: 1_000,
      };
    case "SUBMIT_PASSWORD_INVALID":
      return {
        sutEvent: { type: "SUBMIT_PASSWORD", password: INVALID_PASSWORD, now: clock.now },
        advanceMs: 1_000,
      };
    case "LOCK_TIMEOUT": {
      const lockUntil = state.lockUntil ?? clock.now;
      const after = lockUntil + 1;
      return { sutEvent: { type: "TICK", now: after }, advanceMs: POLICY.LOCK_MS + 2 };
    }
  }
}

/** path 한 줄을 SUT 에 흘려보냄. 매 step 의 SUT status 시퀀스를 반환. */
export function runPathOnSUT(events: PREvent[]): { trace: string[]; final: SUTState } {
  let state: SUTState = {
    status: "idle",
    failCount: 0,
    tokenIssuedAt: null,
    lockUntil: null,
    storedPassword: null,
  };
  const clock: AdapterClock = { now: 1_700_000_000_000 };
  const trace: string[] = [state.status];
  for (const ev of events) {
    const { sutEvent, advanceMs } = adapt(state, ev, clock);
    state = reduce(state, sutEvent);
    clock.now += advanceMs;
    trace.push(state.status);
  }
  return { trace, final: state };
}
