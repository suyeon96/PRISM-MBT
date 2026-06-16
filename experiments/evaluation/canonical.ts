/**
 * LLM 이 자유롭게 지은 state/event 이름을 B1 reference 이름으로 정규화.
 * 발표 시 "fair 비교를 위해 alias 사전을 명시했다" 라고 밝히는 게 정직함.
 *
 * 정규화 정책:
 *   1) 소문자/공백 제거하여 비교
 *   2) alias 사전 hit 우선
 *   3) 부분문자열 contains 매칭 fallback (e.g. "awaitingToken" → "requested" via keyword "token"+"awaiting")
 *   4) 매핑 실패시 원문 그대로 반환 (set diff 에서 unknown 으로 잡힘)
 */

const STATE_ALIASES: Record<string, string[]> = {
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
};

const EVENT_ALIASES: Record<string, string[]> = {
  REQUEST_RESET: ["REQUEST_RESET", "REQUEST", "REQUESTRESET", "RESETREQUEST", "REQUEST_PASSWORD_RESET", "START_RESET", "INITIATE_RESET"],
  SUBMIT_TOKEN_VALID: ["SUBMIT_TOKEN_VALID", "TOKEN_VALID", "VALID_TOKEN", "TOKENOK", "TOKEN_OK", "SUBMITVALIDTOKEN"],
  SUBMIT_TOKEN_INVALID: ["SUBMIT_TOKEN_INVALID", "TOKEN_INVALID", "INVALID_TOKEN", "WRONG_TOKEN", "BAD_TOKEN", "SUBMITINVALIDTOKEN"],
  SUBMIT_TOKEN_EXPIRED: ["SUBMIT_TOKEN_EXPIRED", "TOKEN_EXPIRED", "EXPIRED_TOKEN", "TOKEN_TIMEOUT", "EXPIRE", "TOKEN_EXPIRY"],
  SUBMIT_PASSWORD_VALID: ["SUBMIT_PASSWORD_VALID", "PASSWORD_VALID", "VALID_PASSWORD", "PASSWORDOK", "SUBMITVALIDPASSWORD", "SUBMIT_PASSWORD_STRONG", "PASSWORD_STRONG", "STRONG_PASSWORD", "NEW_PASSWORD_STRONG", "ACCEPT_PASSWORD"],
  SUBMIT_PASSWORD_INVALID: ["SUBMIT_PASSWORD_INVALID", "PASSWORD_INVALID", "INVALID_PASSWORD", "WEAK_PASSWORD", "POLICY_VIOLATION", "SUBMITINVALIDPASSWORD", "SUBMIT_PASSWORD_WEAK", "PASSWORD_WEAK", "REJECT_PASSWORD"],
  LOCK_TIMEOUT: ["LOCK_TIMEOUT", "UNLOCK", "LOCK_EXPIRED", "TIMEOUT_UNLOCK", "AUTO_UNLOCK", "LOCKOUT_TIMEOUT", "LOCKOUT_EXPIRED", "UNLOCK_TIMEOUT"],
};

function norm(s: string): string {
  return s.toLowerCase().replace(/[_\s-]/g, "");
}

function tokenize(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[_\s-]+/).filter((t) => t.length > 0));
}

function jaccard(a: string, b: string): number {
  const A = tokenize(a);
  const B = tokenize(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  const union = A.size + B.size - inter;
  return inter / union;
}

function bestAliasMatch(
  q: string,
  table: Record<string, string[]>,
  jaccardThreshold = 0.45,
): string | null {
  const n = norm(q);
  // (1) exact normalized match
  for (const [canon, aliases] of Object.entries(table)) {
    if (aliases.map(norm).includes(n)) return canon;
  }
  // (2) substring match
  for (const [canon, aliases] of Object.entries(table)) {
    if (aliases.map(norm).some((a) => n.includes(a) || a.includes(n))) return canon;
  }
  // (3) token-set Jaccard — pick the highest-scoring canon above threshold
  let best: { canon: string; score: number } | null = null;
  for (const [canon, aliases] of Object.entries(table)) {
    for (const alias of aliases) {
      const s = jaccard(q, alias);
      if (s >= jaccardThreshold && (best === null || s > best.score)) best = { canon, score: s };
    }
  }
  return best?.canon ?? null;
}

export function canonState(s: string): string {
  return bestAliasMatch(s, STATE_ALIASES) ?? s;
}

export function canonEvent(e: string): string {
  return bestAliasMatch(e, EVENT_ALIASES) ?? e;
}

export const CANONICAL_STATES = Object.keys(STATE_ALIASES);
export const CANONICAL_EVENTS = Object.keys(EVENT_ALIASES);
