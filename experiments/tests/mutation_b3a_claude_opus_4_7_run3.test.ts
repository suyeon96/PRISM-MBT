/**
 * Auto-generated mutation test file. Do not edit.
 * Source: b3a claude-opus-4-7 run 3 (8 passing paths).
 */
import { describe, it, expect } from "vitest";
import { initial, reduce, POLICY, type SUTEvent, type SUTState } from "../domains/password-reset/sut_clean.ts";
import { canonEvent, canonState } from "../evaluation/canonical.ts";

function adapt(state: SUTState, evType: string, now: number): { sutEvent: SUTEvent; advanceMs: number } | null {
  switch (canonEvent(evType)) {
    case "REQUEST_RESET": return { sutEvent: { type: "REQUEST_RESET", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_VALID": return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_INVALID": return { sutEvent: { type: "SUBMIT_TOKEN", token: "invalid", now }, advanceMs: 1000 };
    case "SUBMIT_TOKEN_EXPIRED": { const issued = state.tokenIssuedAt ?? now; return { sutEvent: { type: "SUBMIT_TOKEN", token: "valid", now: issued + POLICY.TOKEN_TTL_MS + 1 }, advanceMs: POLICY.TOKEN_TTL_MS + 2 }; }
    case "SUBMIT_PASSWORD_VALID": return { sutEvent: { type: "SUBMIT_PASSWORD", password: "Password1", now }, advanceMs: 1000 };
    case "SUBMIT_PASSWORD_INVALID": return { sutEvent: { type: "SUBMIT_PASSWORD", password: "password1", now }, advanceMs: 1000 };
    case "LOCK_TIMEOUT": { const until = state.lockUntil ?? now; return { sutEvent: { type: "TICK", now: until + 1 }, advanceMs: POLICY.LOCK_MS + 2 }; }
    default: return null;
  }
}

const paths = [
  {
    "id": "T1",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE"
    ],
    "expected": "done"
  },
  {
    "id": "T3",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_INVALID",
      "REJECT_TOKEN_INVALID"
    ],
    "expected": "requested"
  },
  {
    "id": "T5",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_INVALID",
      "SUBMIT_TOKEN_INVALID",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE"
    ],
    "expected": "done"
  },
  {
    "id": "T8",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_WEAK",
      "REJECT_PASSWORD_POLICY"
    ],
    "expected": "resetting"
  },
  {
    "id": "T9",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_WEAK",
      "REJECT_PASSWORD_POLICY",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE"
    ],
    "expected": "done"
  },
  {
    "id": "T10",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE",
      "SUBMIT_TOKEN_REUSED",
      "REJECT_TOKEN_ALREADY_USED"
    ],
    "expected": "done"
  },
  {
    "id": "T12",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL_1",
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL_2",
      "INVALIDATE_TOKEN_1",
      "SUBMIT_TOKEN_2_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE"
    ],
    "expected": "done"
  },
  {
    "id": "T14",
    "events": [
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE",
      "REQUEST_RESET",
      "RECEIVE_TOKEN_EMAIL_NEW",
      "SUBMIT_TOKEN_VALID",
      "SUBMIT_NEW_PASSWORD_VALID",
      "PASSWORD_SAVED",
      "NOTIFY_USER_COMPLETE"
    ],
    "expected": "done"
  }
];

describe("Mutation: b3a claude-opus-4-7 run3 × clean SUT", () => {
  for (const p of paths) {
    it(p.id + ": " + p.events.join(" → "), () => {
      let state = initial();
      let now = 1_700_000_000_000;
      for (const ev of p.events) {
        const a = adapt(state, ev, now);
        if (!a) continue;
        state = reduce(state, a.sutEvent);
        now += a.advanceMs;
      }
      expect(canonState(state.status)).toBe(canonState(p.expected));
    });
  }
});
