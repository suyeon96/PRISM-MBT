/**
 * Auto-generated mutation test file. Do not edit.
 * Source: b2a claude-opus-4-7 run 1 (11 passing paths).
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
      "REQUEST_RESET"
    ],
    "expected": "requested"
  },
  {
    "id": "T2",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID"
    ],
    "expected": "resetting"
  },
  {
    "id": "T3",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "PASSWORD_SUBMIT_VALID"
    ],
    "expected": "done"
  },
  {
    "id": "T4",
    "events": [
      "REQUEST_RESET",
      "REQUEST_RESET"
    ],
    "expected": "requested"
  },
  {
    "id": "T5",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_INVALID"
    ],
    "expected": "requested"
  },
  {
    "id": "T7",
    "events": [
      "REQUEST_RESET",
      "TOKEN_EXPIRED"
    ],
    "expected": "idle"
  },
  {
    "id": "T8",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "REQUEST_RESET"
    ],
    "expected": "requested"
  },
  {
    "id": "T9",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "PASSWORD_SUBMIT_INVALID"
    ],
    "expected": "resetting"
  },
  {
    "id": "T13",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "PASSWORD_SUBMIT_VALID",
      "TOKEN_SUBMIT_VALID"
    ],
    "expected": "done"
  },
  {
    "id": "T14",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "PASSWORD_SUBMIT_VALID",
      "TOKEN_SUBMIT_INVALID"
    ],
    "expected": "done"
  },
  {
    "id": "T15",
    "events": [
      "REQUEST_RESET",
      "TOKEN_SUBMIT_VALID",
      "PASSWORD_SUBMIT_VALID",
      "REQUEST_RESET"
    ],
    "expected": "requested"
  }
];

describe("Mutation: b2a claude-opus-4-7 run1 × clean SUT", () => {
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
