/**
 * Example DomainProfile — password reset.
 *
 * This file shows the full shape of a DomainProfile that PRISM's
 * Simulate (S) and Matrix (M) stages will consume. It is intentionally
 * minimal: copy this directory, point `specPath` and the adapter at
 * your own SUT, and you have a working PRISM domain.
 *
 * The catalog and signature here are stubs — fill them in with your
 * own injected defects (if you are running a study) or leave the
 * catalog empty (if you are validating production code).
 */

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  POLICY,
  initial,
  reduce,
  type SUTEvent,
  type SUTState,
} from "./sut.ts";
import type { DomainProfile, SUTRunResult } from "../../src/domain/types.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// 1) Canonical vocabulary.
// LLM-generated FSMs use varied names; canonical aliases normalize them to
// the SUT's vocabulary. Keys are the SUT's canonical names; values are the
// synonyms PRISM's canonical matcher will accept.
// ---------------------------------------------------------------------------

const STATE_ALIASES = {
  idle:      ["idle", "initial", "start", "ready", "init"],
  requested: ["requested", "tokenpending", "awaitingtoken", "tokensent"],
  resetting: ["resetting", "newpassword", "passwordentry", "verified"],
  locked:    ["locked", "blocked", "lockout", "accountlocked"],
  done:      ["done", "completed", "success", "finished", "resetcomplete"],
} as const;

const EVENT_ALIASES = {
  REQUEST_RESET:           ["REQUEST_RESET", "REQUEST", "START_RESET", "INITIATE_RESET"],
  SUBMIT_TOKEN_VALID:      ["SUBMIT_TOKEN_VALID", "TOKEN_VALID", "VALID_TOKEN"],
  SUBMIT_TOKEN_INVALID:    ["SUBMIT_TOKEN_INVALID", "TOKEN_INVALID", "INVALID_TOKEN", "WRONG_TOKEN"],
  SUBMIT_TOKEN_EXPIRED:    ["SUBMIT_TOKEN_EXPIRED", "TOKEN_EXPIRED", "EXPIRED_TOKEN"],
  SUBMIT_PASSWORD_VALID:   ["SUBMIT_PASSWORD_VALID", "PASSWORD_VALID", "STRONG_PASSWORD"],
  SUBMIT_PASSWORD_INVALID: ["SUBMIT_PASSWORD_INVALID", "PASSWORD_INVALID", "WEAK_PASSWORD"],
  LOCK_TIMEOUT:            ["LOCK_TIMEOUT", "UNLOCK", "LOCK_EXPIRED", "AUTO_UNLOCK"],
} as const;

const KNOWN_EVENTS = new Set<string>(Object.keys(EVENT_ALIASES));

// ---------------------------------------------------------------------------
// 2) Adapter: drive the SUT from a sequence of canonical event names.
// Translates canonical names into the SUT's parameterized SUTEvent shape and
// returns the per-step status trace.
// ---------------------------------------------------------------------------

const STRONG_PASSWORD = "Password1";   // satisfies the policy
const WEAK_PASSWORD   = "password1";   // missing uppercase

function toSUTEvent(name: string, state: SUTState, now: number): SUTEvent | null {
  switch (name) {
    case "REQUEST_RESET":           return { type: "REQUEST_RESET", now };
    case "SUBMIT_TOKEN_VALID":      return { type: "SUBMIT_TOKEN", token: "valid", now };
    case "SUBMIT_TOKEN_INVALID":    return { type: "SUBMIT_TOKEN", token: "invalid", now };
    case "SUBMIT_TOKEN_EXPIRED": {
      const issued = state.tokenIssuedAt ?? now;
      return { type: "SUBMIT_TOKEN", token: "valid", now: issued + POLICY.TOKEN_TTL_MS + 1 };
    }
    case "SUBMIT_PASSWORD_VALID":   return { type: "SUBMIT_PASSWORD", password: STRONG_PASSWORD, now };
    case "SUBMIT_PASSWORD_INVALID": return { type: "SUBMIT_PASSWORD", password: WEAK_PASSWORD,   now };
    case "LOCK_TIMEOUT": {
      const until = state.lockUntil ?? now;
      return { type: "TICK", now: until + 1 };
    }
    default: return null;
  }
}

function runPathOnSUT(events: readonly string[]): SUTRunResult {
  let state = initial();
  let now = 1_700_000_000_000;
  const trace: string[] = [state.status];
  for (const name of events) {
    const ev = toSUTEvent(name, state, now);
    if (ev === null) continue;
    state = reduce(state, ev);
    now += 1_000;
    trace.push(state.status);
  }
  return { final: { status: state.status }, trace };
}

// ---------------------------------------------------------------------------
// 3) Defect signatures.
// Leave the catalog empty if you are not running a study with injected bugs.
// ---------------------------------------------------------------------------

function hypothesizeDefect(
  _events: readonly string[],
  _expected: string,
  _actual: string,
): string | null {
  return null;
}

// ---------------------------------------------------------------------------
// 4) The profile itself.
// ---------------------------------------------------------------------------

export const passwordResetExampleProfile: DomainProfile = {
  feature: "example/password-reset",
  specPath: resolve(HERE, "spec.md"),
  knownEvents: KNOWN_EVENTS,
  canonical: { states: STATE_ALIASES, events: EVENT_ALIASES },
  runPathOnSUT,
  defectCatalog: [],
  hypothesizeDefect,
  sutEventHints: [
    "SUT events: REQUEST_RESET, SUBMIT_TOKEN_VALID, SUBMIT_TOKEN_INVALID,",
    "  SUBMIT_TOKEN_EXPIRED, SUBMIT_PASSWORD_VALID, SUBMIT_PASSWORD_INVALID, LOCK_TIMEOUT.",
    "Modeling conventions:",
    "- Every listed event must appear in at least one transition.",
    "- SUBMIT_TOKEN_EXPIRED is a distinct branch returning to the initial/idle state.",
    "- SUBMIT_PASSWORD_INVALID is a distinct branch from the password-entry state.",
    "- Cumulative counter: SUBMIT_TOKEN_INVALID accumulates failCount with guard",
    "  'failCount >= MAX_FAIL'; reaching the threshold transitions to locked.",
    "- Time bound: LOCK_TIMEOUT auto-recovers from locked back to idle.",
  ].join("\n"),
  policyValues:  { MAX_FAIL: 5, failCount: 5 },
  counterEvents: { MAX_FAIL: "SUBMIT_TOKEN_INVALID", failCount: "SUBMIT_TOKEN_INVALID" },
};

// Note: this example does NOT auto-register on import. Real users should
// register their profile explicitly from their own entry point:
//
//   import { registerDomainProfile } from "prism-mbt/domain/registry";
//   import { passwordResetExampleProfile } from "./profile.ts";
//   registerDomainProfile(passwordResetExampleProfile);
//
// The repository's own `experiments/domains/password-reset/profile.ts`
// uses side-effect registration because the orchestrator imports it at
// startup; that pattern is fine for a single-domain app, but the
// example here is meant to be copied, not imported.
