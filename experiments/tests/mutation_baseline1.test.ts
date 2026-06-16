/**
 * Mutation test target — baseline1 paths 를 clean SUT 에 적용.
 * Stryker 가 sut/passwordReset_clean.ts 를 mutate → 이 test 가 mutation 을 kill.
 *
 * → mutation score (RQ5) 측정.
 */
import { describe, expect, it } from "vitest";
import { initial, reduce, POLICY, type SUTEvent, type SUTState } from "../domains/password-reset/sut_clean.ts";
import { generatePaths } from "../baselines/b1_human/paths.ts";
import type { PREvent } from "../baselines/b1_human/machine.ts";

function adapt(state: SUTState, ev: PREvent, now: number): { sutEvent: SUTEvent; advanceMs: number } {
  switch (ev.type) {
    case "REQUEST_RESET":
      return { sutEvent: { type: "REQUEST_RESET", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_VALID":
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_INVALID":
      return { sutEvent: { type: "SUBMIT_TOKEN", token: "invalid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_EXPIRED": {
      const issued = state.tokenIssuedAt ?? now;
      return {
        sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: issued + POLICY.TOKEN_TTL_MS + 1 },
        advanceMs: POLICY.TOKEN_TTL_MS + 2,
      };
    }
    case "SUBMIT_PASSWORD_VALID":
      return { sutEvent: { type: "SUBMIT_PASSWORD", password: "Password1", now }, advanceMs: 1000 };
    case "SUBMIT_PASSWORD_INVALID":
      return { sutEvent: { type: "SUBMIT_PASSWORD", password: "password1", now }, advanceMs: 1000 };
    case "LOCK_TIMEOUT": {
      const until = state.lockUntil ?? now;
      return { sutEvent: { type: "TICK", now: until + 1 }, advanceMs: POLICY.LOCK_MS + 2 };
    }
  }
}

describe("Mutation target — baseline1 paths × clean SUT", () => {
  const paths = generatePaths();
  for (const p of paths) {
    it(`${p.id}: ${p.events.map((e) => e.type).join(" → ")}`, () => {
      let state = initial();
      let now = 1_700_000_000_000;
      for (const ev of p.events) {
        const { sutEvent, advanceMs } = adapt(state, ev, now);
        state = reduce(state, sutEvent);
        now += advanceMs;
      }
      expect(state.status).toBe(p.expectedFinalStateValue);
    });
  }
});
