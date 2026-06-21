/**
 * Example System Under Test — password reset.
 *
 * This is a clean reference implementation (no injected defects). The
 * paired DomainProfile in `profile.ts` adapts PRISM's canonical event
 * vocabulary onto this SUT's `reduce(state, event)` shape.
 *
 * For the experimental SUT with injected defects (BUG-1/2/3), see
 * `experiments/domains/password-reset/sut.ts`.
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
  TOKEN_TTL_MS: 15 * 60 * 1000,    // 15 minutes
  MAX_FAIL: 5,                      // 5 failed tokens → lock
  LOCK_MS: 30 * 60 * 1000,          // 30 minutes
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
  if (!/[A-Z]/.test(pw)) return false;
  return true;
}

export function reduce(state: SUTState, event: SUTEvent): SUTState {
  // auto-unlock once the lockout period elapses
  if (state.status === "locked" && state.lockUntil !== null && event.now >= state.lockUntil) {
    state = { ...state, status: "idle", failCount: 0, lockUntil: null };
  }

  switch (event.type) {
    case "REQUEST_RESET": {
      if (state.status === "locked") return state;
      return { ...state, status: "requested", tokenIssuedAt: event.now, failCount: 0 };
    }
    case "SUBMIT_TOKEN": {
      if (state.status !== "requested") return state;
      const expired =
        state.tokenIssuedAt === null ||
        event.now - state.tokenIssuedAt > POLICY.TOKEN_TTL_MS;
      if (expired) return { ...state, status: "idle", tokenIssuedAt: null };
      if (event.token === "valid") {
        return { ...state, status: "resetting", failCount: 0 };
      }
      const newFail = state.failCount + 1;
      if (newFail >= POLICY.MAX_FAIL) {
        return {
          ...state,
          status: "locked",
          failCount: newFail,
          lockUntil: event.now + POLICY.LOCK_MS,
          tokenIssuedAt: null,
        };
      }
      return { ...state, failCount: newFail };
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
