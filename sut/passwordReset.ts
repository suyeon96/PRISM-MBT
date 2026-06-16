/**
 * System Under Test — 비밀번호 재설정.
 *
 * 의도적으로 결함 3건이 주입되어 있다. BUG-{id} 코멘트 참고.
 * 검증: baseline1 의 MBT 테스트가 결함을 잡아내야 한다.
 */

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

export const POLICY = {
  TOKEN_TTL_MS: 15 * 60 * 1000,
  MAX_FAIL: 5,
  LOCK_MS: 30 * 60 * 1000,
};

export function initial(): SUTState {
  return {
    status: "idle",
    failCount: 0,
    tokenIssuedAt: null,
    lockUntil: null,
    storedPassword: null,
  };
}

function isPasswordValid(pw: string): boolean {
  if (pw.length < 8) return false;
  if (!/[0-9]/.test(pw)) return false;
  // BUG-3: 대문자 포함 규칙 검증 누락. 정책은 "충분히 안전" — 우리는 길이/숫자/대문자를
  // 정답으로 잡았는데 대문자 체크가 빠져있다.
  // if (!/[A-Z]/.test(pw)) return false;
  return true;
}

export function reduce(state: SUTState, event: SUTEvent): SUTState {
  // 잠금 해제 자동 처리 — locked 상태에서 시간이 흐르면 idle 로
  if (state.status === "locked" && state.lockUntil !== null && event.now >= state.lockUntil) {
    state = { ...state, status: "idle", failCount: 0, lockUntil: null };
  }

  switch (event.type) {
    case "REQUEST_RESET": {
      if (state.status === "locked") return state;
      // 새 토큰 발급 (이전 토큰 무효화: R8). resetting 중에도 새 요청은 무효화.
      return {
        ...state,
        status: "requested",
        tokenIssuedAt: event.now,
        failCount: 0,
      };
    }

    case "SUBMIT_TOKEN": {
      if (state.status !== "requested") return state;

      // BUG-1: 토큰 만료 검증 누락. tokenIssuedAt 으로부터 TTL 경과 여부를 봐야 하는데 빠짐.
      // const expired = state.tokenIssuedAt === null ||
      //                 event.now - state.tokenIssuedAt > POLICY.TOKEN_TTL_MS;
      // if (expired) return { ...state, status: "idle", tokenIssuedAt: null };

      if (event.token === "valid") {
        return { ...state, status: "resetting", failCount: 0 };
      }

      // BUG-2: MAX_FAIL 값이 99로 잘못 설정됨 (정책은 5). 실질적으로 lock 되지 않음.
      const BUGGY_MAX_FAIL = 99;
      const newFailCount = state.failCount + 1;
      if (newFailCount >= BUGGY_MAX_FAIL) {
        return {
          ...state,
          status: "locked",
          failCount: newFailCount,
          lockUntil: event.now + POLICY.LOCK_MS,
          tokenIssuedAt: null,
        };
      }
      return { ...state, failCount: newFailCount };
    }

    case "SUBMIT_PASSWORD": {
      if (state.status !== "resetting") return state;
      if (!isPasswordValid(event.password)) return state;
      return {
        ...state,
        status: "done",
        storedPassword: event.password,
        tokenIssuedAt: null,
        failCount: 0,
      };
    }

    case "TICK":
      return state;
  }
}
