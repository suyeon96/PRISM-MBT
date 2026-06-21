/**
 * DomainProfile — password-reset (scenario 1).
 *
 * 기존 baseline1_human/adapter.ts 의 runPathOnSUT 와 evaluation/defect_catalog_pr.ts
 * 의 BUG-1/2/3 카탈로그를 한 곳으로 모아 PRISM 코어에 등록한다.
 */
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  runPathOnSUT as baselineRunPathOnSUT,
  type AdapterClock,
} from "../../baselines/b1_human/adapter.ts";
import type { PREvent } from "../../baselines/b1_human/machine.ts";
import { DEFECT_CATALOG } from "../../evaluation/defect_catalog_pr.ts";
import type { DomainProfile, SUTRunResult } from "../../../prism/src/domain/types.ts";
import { registerDomainProfile } from "../../../prism/src/domain/registry.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

const KNOWN_EVENTS = new Set([
  "REQUEST_RESET",
  "SUBMIT_TOKEN_VALID",
  "SUBMIT_TOKEN_INVALID",
  "SUBMIT_TOKEN_EXPIRED",
  "SUBMIT_PASSWORD_VALID",
  "SUBMIT_PASSWORD_INVALID",
  "LOCK_TIMEOUT",
]);

const STATE_ALIASES = {
  idle: ["idle", "initial", "start", "ready", "none", "init"],
  requested: [
    "requested", "tokenissued", "tokensent", "awaitingtoken", "awaittoken", "pending",
    "emailsent", "tokenpending", "tokensubmission", "tokenstage", "tokeninput",
  ],
  resetting: [
    "resetting", "resettingpassword", "newpassword", "newpasswordentry", "passwordreset",
    "settingpassword", "enterpassword", "passwordinput", "passwordstage", "verified",
    "tokenverified", "verifyingtoken", "awaitingnewpassword",
  ],
  locked: ["locked", "blocked", "lockout", "accountlocked", "lockedout"],
  done: ["done", "completed", "success", "finished", "resetcomplete", "complete", "passwordaccepted"],
} as const;

const EVENT_ALIASES = {
  REQUEST_RESET: ["REQUEST_RESET", "REQUEST", "REQUESTRESET", "RESETREQUEST", "REQUEST_PASSWORD_RESET", "START_RESET", "INITIATE_RESET"],
  SUBMIT_TOKEN_VALID: ["SUBMIT_TOKEN_VALID", "TOKEN_VALID", "VALID_TOKEN", "TOKENOK", "TOKEN_OK", "SUBMITVALIDTOKEN"],
  SUBMIT_TOKEN_INVALID: ["SUBMIT_TOKEN_INVALID", "TOKEN_INVALID", "INVALID_TOKEN", "WRONG_TOKEN", "BAD_TOKEN", "SUBMITINVALIDTOKEN"],
  SUBMIT_TOKEN_EXPIRED: ["SUBMIT_TOKEN_EXPIRED", "TOKEN_EXPIRED", "EXPIRED_TOKEN", "TOKEN_TIMEOUT", "EXPIRE", "TOKEN_EXPIRY"],
  SUBMIT_PASSWORD_VALID: ["SUBMIT_PASSWORD_VALID", "PASSWORD_VALID", "VALID_PASSWORD", "PASSWORDOK", "SUBMITVALIDPASSWORD", "SUBMIT_PASSWORD_STRONG", "PASSWORD_STRONG", "STRONG_PASSWORD", "NEW_PASSWORD_STRONG", "ACCEPT_PASSWORD"],
  SUBMIT_PASSWORD_INVALID: ["SUBMIT_PASSWORD_INVALID", "PASSWORD_INVALID", "INVALID_PASSWORD", "WEAK_PASSWORD", "POLICY_VIOLATION", "SUBMITINVALIDPASSWORD", "SUBMIT_PASSWORD_WEAK", "PASSWORD_WEAK", "REJECT_PASSWORD"],
  LOCK_TIMEOUT: ["LOCK_TIMEOUT", "UNLOCK", "LOCK_EXPIRED", "TIMEOUT_UNLOCK", "AUTO_UNLOCK", "LOCKOUT_TIMEOUT", "LOCKOUT_EXPIRED", "UNLOCK_TIMEOUT"],
} as const;

function runPathOnSUT(events: readonly string[]): SUTRunResult {
  const prEvents: PREvent[] = events.map((t) => ({ type: t } as PREvent));
  const { trace, final } = baselineRunPathOnSUT(prEvents);
  return { trace, final: { status: final.status } };
}

function hypothesizeDefect(
  events: readonly string[],
  expected: string,
  actual: string,
): string | null {
  // BUG-1: TOKEN_EXPIRED 가 path 에 있는데 SUT 가 만료 토큰을 valid 처리해서
  // resetting/done 으로 진행한 경우. (LLM-FSM 이 TOKEN_EXPIRED 를 self-loop 으로
  // 모델링하면 expected 가 idle 이 아니라 tokenPending(=requested) 가 됨. 그래도
  // actual 이 resetting/done 자체가 SUT 결함의 직접 신호이므로 시그너처는 그것을 본다.)
  if (events.includes("SUBMIT_TOKEN_EXPIRED") &&
      (actual === "resetting" || actual === "done") &&
      expected !== actual) {
    return "BUG-1";
  }
  if (events.includes("SUBMIT_TOKEN_INVALID")) {
    if (expected === "locked" && actual !== "locked") return "BUG-2";
    if (events.includes("LOCK_TIMEOUT") && expected === "idle" && actual !== "idle") return "BUG-2";
  }
  if (events.includes("SUBMIT_PASSWORD_INVALID") && expected === "resetting" && actual === "done") {
    return "BUG-3";
  }
  return null;
}

export const passwordResetProfile: DomainProfile = {
  feature: "password/reset",
  specPath: resolve(HERE, "spec.md"),
  knownEvents: KNOWN_EVENTS,
  canonical: { states: STATE_ALIASES, events: EVENT_ALIASES },
  runPathOnSUT,
  defectCatalog: DEFECT_CATALOG,
  hypothesizeDefect,
  policyValues: {
    MAX_FAIL: 5,
    failCount: 5,
    TOKEN_TTL_MS: 900_000,  // 15 min, but rarely guard variable
  },
  counterEvents: {
    MAX_FAIL: "SUBMIT_TOKEN_INVALID",
    failCount: "SUBMIT_TOKEN_INVALID",
  },
  sutEventHints: [
    "SUT events: REQUEST_RESET, SUBMIT_TOKEN_VALID, SUBMIT_TOKEN_INVALID, SUBMIT_TOKEN_EXPIRED, SUBMIT_PASSWORD_VALID, SUBMIT_PASSWORD_INVALID, LOCK_TIMEOUT.",
    "",
    "Modeling conventions:",
    "- EVERY listed event MUST appear in at least one transition. Missing any of them",
    "  collapses a defect class out of the test surface.",
    "- Single-step negatives are DISTINCT failure modes — each gets its own branch:",
    "  · SUBMIT_TOKEN_EXPIRED: token TTL elapsed before submission. Model it explicitly",
    "    as a separate branch from the token-pending state (NOT as a derived effect of",
    "    TICK followed by SUBMIT_TOKEN_VALID, and NOT collapsed into SUBMIT_TOKEN_INVALID).",
    "    The transition MUST return to the initial/idle state (so the user must start over),",
    "    NOT self-loop back to the token-pending state.",
    "  · SUBMIT_PASSWORD_INVALID: password policy violation (weak password). A separate",
    "    branch from the password-entry state.",
    "- Cumulative counter: SUBMIT_TOKEN_INVALID accumulates failCount; an integer threshold",
    "  (e.g. MAX_FAIL=5) escalates to a locked state with a guard like 'failCount >= MAX_FAIL'.",
    "- Time bound: LOCK_TIMEOUT auto-recovers from locked back to the entry state.",
  ].join("\n"),
};

registerDomainProfile(passwordResetProfile);
