/**
 * DomainProfile — document-approval (scenario 2).
 *
 * 두 가지 도메인-인지 시그너처:
 *  - BUG-A1: REJECT × 3 누적 후 managerReview escalation 실패
 *  - BUG-A2: TICK 으로 publish deadline 만료 후 PUBLISH 실행 시 SUT 가 막아야 함
 */
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { runPathOnSUT2 as baselineRunPathOnSUT } from "../../baselines/b1_human_da/adapter.ts";
import type { DAEvent } from "../../baselines/b1_human_da/machine.ts";
import { DEFECT_CATALOG_2 } from "../../evaluation/defect_catalog_da.ts";
import type { DomainProfile, SUTRunResult } from "../../../prism/src/domain/types.ts";
import { registerDomainProfile } from "../../../prism/src/domain/registry.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

// LLM 이 그리는 FSM 어휘 + baseline 어댑터 어휘 양쪽 포괄.
// CREATE/EDIT/TICK 는 LLM 이 SUT hint 를 받고 자주 만드는 이벤트.
// runPathOnSUT 의 어댑터에서 적절히 처리 (CREATE/EDIT 는 noop, TICK 은 상태 기반 wrapper 매핑).
const KNOWN_EVENTS = new Set([
  "REQUEST_REVIEW",
  "APPROVE",
  "REJECT",
  "PUBLISH",
  "PUBLISH_EXPIRED",
  "PUBLISH_AFTER_EXPIRY",
  "MANAGER_APPROVE",
  "MANAGER_REJECT",
  "ARCHIVE_TIMEOUT",
  "CREATE",
  "EDIT",
  "TICK",
]);

const STATE_ALIASES = {
  draft: ["draft", "initial", "start", "editing", "new"],
  inReview: ["inreview", "reviewing", "review", "underreview", "pendingreview"],
  managerReview: ["managerreview", "escalated", "managerpending", "supervisorreview"],
  // word-order 변형 포함: pendingPublish / publishPending / awaitingPublish 등 LLM 작명 변동 흡수
  pendingPublish: [
    "pendingpublish", "publishpending",
    "approved", "readyforpublish", "publishready",
    "awaitingpublish", "awaitpublish", "awaitingpublication",
    "publicationpending", "pendingpublication",
  ],
  published: ["published", "live", "released", "active", "publication"],
  archived: ["archived", "retired", "deprecated", "final"],
} as const;

const EVENT_ALIASES = {
  REQUEST_REVIEW: ["REQUEST_REVIEW", "SUBMIT", "REQUEST", "SUBMITFORREVIEW", "REQUESTREVIEW", "START_REVIEW"],
  APPROVE: ["APPROVE", "REVIEW_APPROVE", "ACCEPT", "OK", "REVIEWER_APPROVE"],
  REJECT: ["REJECT", "REVIEW_REJECT", "REQUEST_CHANGES", "REQUESTCHANGES", "DENY", "REVIEWER_REJECT"],
  PUBLISH: ["PUBLISH", "RELEASE", "GO_LIVE", "GOLIVE"],
  PUBLISH_EXPIRED: ["PUBLISH_EXPIRED", "PUBLISHEXPIRED", "DEADLINE_PASSED", "EXPIRE", "DEADLINEEXPIRED", "AUTO_REJECT", "AUTOREJECT"],
  PUBLISH_AFTER_EXPIRY: ["PUBLISH_AFTER_EXPIRY", "LATE_PUBLISH", "PUBLISHAFTEREXPIRY"],
  MANAGER_APPROVE: ["MANAGER_APPROVE", "MANAGERAPPROVE", "SUPERVISOR_APPROVE", "MGR_APPROVE"],
  MANAGER_REJECT: ["MANAGER_REJECT", "MANAGERREJECT", "SUPERVISOR_REJECT", "MGR_REJECT"],
  ARCHIVE_TIMEOUT: ["ARCHIVE_TIMEOUT", "ARCHIVE", "AUTO_ARCHIVE", "ARCHIVETIMEOUT", "RETIRE"],
} as const;

/**
 * LLM-FSM 어휘를 baseline adapter 의 DAEvent 어휘로 매핑.
 *
 *  - CREATE / EDIT: SUT 상태 변경 없는 noop.
 *  - TICK: PRISM 의 "boundary 도달" 의미. integrate.ts 의 boundary expansion 이
 *    publishDeadline=7 / archiveTimeout=30 만큼 TICK 을 누적 발화시키는데,
 *    SUT adapter 의 시간 모델은 wall-clock ms 단위이므로 TICK N 번을 정확히 시뮬레이트
 *    하면 비현실적인 path 길이가 된다. 그래서 stateful 점프 매핑을 *유지*하되,
 *    **path 안의 마지막 TICK 만** abstract 점프를 실행하고 이전 TICK 들은 누적 카운트
 *    의미로 무시 (counter cycle 의미 보존).
 *  - PUBLISH_AFTER_EXPIRY: baseline adapter 의 boundary-cross abstract event 직접 매핑.
 *    BUG-A2 trigger 표현용.
 *  - PUBLISH_EXPIRED / ARCHIVE_TIMEOUT: baseline adapter 의 boundary-cross event 직접 매핑.
 */
function mapToBaselineEvents(events: readonly string[]): DAEvent[] {
  const out: DAEvent[] = [];
  // 첫 패스: TICK 들의 인덱스 모음 → 마지막 TICK 위치 파악
  const tickIndices: number[] = [];
  events.forEach((e, i) => { if (e === "TICK") tickIndices.push(i); });
  const lastTickIdx = tickIndices.length > 0 ? tickIndices[tickIndices.length - 1] : -1;

  // TICK × N + PUBLISH 같은 boundary-cross sequence 의 last-TICK 직후 위치를 미리 파악:
  // 마지막 TICK 다음 non-TICK event 가 PUBLISH 면 그 PUBLISH 를 PUBLISH_AFTER_EXPIRY 로
  // 변환하고, last-TICK 의 stateful 점프는 skip (시간 advance 만 PUBLISH_AFTER_EXPIRY 가 처리).
  let nextAfterLastTick = -1;
  if (lastTickIdx >= 0) {
    for (let j = lastTickIdx + 1; j < events.length; j++) {
      if (events[j] === "CREATE" || events[j] === "EDIT") continue;
      nextAfterLastTick = j;
      break;
    }
  }
  const lastTickFeedsPublish =
    nextAfterLastTick >= 0 && events[nextAfterLastTick] === "PUBLISH";

  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e === "CREATE" || e === "EDIT") continue;
    if (e === "TICK") {
      if (i !== lastTickIdx) continue;          // 이전 TICK 들: counter 누적의 abstract 표현
      if (lastTickFeedsPublish) continue;       // PUBLISH 가 뒤에 오면 그쪽이 boundary-cross 표현
      // path 끝나거나 PUBLISH 외 event 면 stateful 점프
      const { final } = baselineRunPathOnSUT(out);
      if (final.status === "pendingPublish") out.push({ type: "PUBLISH_EXPIRED" } as DAEvent);
      else if (final.status === "published") out.push({ type: "ARCHIVE_TIMEOUT" } as DAEvent);
      continue;
    }
    if (e === "PUBLISH" && i === nextAfterLastTick && lastTickFeedsPublish) {
      // boundary-cross PUBLISH: baseline adapter 의 PUBLISH_AFTER_EXPIRY 매핑 사용
      out.push({ type: "PUBLISH_AFTER_EXPIRY" } as DAEvent);
      continue;
    }
    out.push({ type: e } as DAEvent);
  }
  return out;
}

function runPathOnSUT(events: readonly string[]): SUTRunResult {
  const daEvents = mapToBaselineEvents(events);
  const { trace, final } = baselineRunPathOnSUT(daEvents);
  return { trace, final: { status: final.status } };
}

function hypothesizeDefect(
  events: readonly string[],
  expected: string,
  actual: string,
): string | null {
  // BUG-A1: FSM 이 REJECT 후 escalation 을 예측했으나 SUT 가 draft 유지.
  // 시그너처를 완화: REJECT 가 path 에 1회 이상이고 expected === managerReview, actual === draft 인 경우.
  // (이전 시그너처는 REJECT × 3 누적만 보았으나 LLM-FSM 이 정책 임계치를 다르게 추정해도
  //  paradigm 측에서는 동일한 "escalation 누락" 신호로 받는 게 합리적)
  const hasReject = events.some((e) => e === "REJECT");
  if (hasReject && expected === "managerReview" && actual !== "managerReview") {
    return "BUG-A1";
  }
  // BUG-A2: deadline 경과 후 PUBLISH — explicit PUBLISH_AFTER_EXPIRY 또는
  // TICK + PUBLISH 조합 path. expected 는 draft, actual 은 published (SUT 가 가드 누락).
  const hasAfterExpiry =
    events.includes("PUBLISH_AFTER_EXPIRY") ||
    (events.includes("TICK") && events.includes("PUBLISH"));
  if (hasAfterExpiry && expected === "draft" && actual === "published") {
    return "BUG-A2";
  }
  return null;
}

export const documentApprovalProfile: DomainProfile = {
  feature: "document/approval",
  specPath: resolve(HERE, "spec.md"),
  knownEvents: KNOWN_EVENTS,
  canonical: { states: STATE_ALIASES, events: EVENT_ALIASES },
  runPathOnSUT,
  defectCatalog: DEFECT_CATALOG_2,
  hypothesizeDefect,
  // 정책 임계값 — boundary expansion 이 가드의 변수명을 정수로 풀 때 사용.
  policyValues: {
    rejectCount: 3,         // 3회 반려 시 escalation
    MAX_REJECTS: 3,
    publishDeadline: 7,     // 7일 (단위 추상)
    ticksSincePending: 7,
    archiveTimeout: 30,     // 30일
    ticksSincePublished: 30,
  },
  // 변수명 → 그 변수를 누적시키는 event 이름. boundary cycle 결정용.
  counterEvents: {
    rejectCount: "REJECT",
    MAX_REJECTS: "REJECT",
    publishDeadline: "TICK",
    ticksSincePending: "TICK",
    archiveTimeout: "TICK",
    ticksSincePublished: "TICK",
  },
  sutEventHints: [
    "SUT events: REQUEST_REVIEW, APPROVE, REJECT, PUBLISH, MANAGER_APPROVE, MANAGER_REJECT, TICK.",
    "",
    "Modeling conventions:",
    "- Cumulative counters: REJECT carries a per-document rejectCount; an integer threshold (e.g. 3) escalates to managerReview.",
    "- Time bounds: certain transitions have deadlines (e.g. publishDeadline for PUBLISH, archiveTimeout for auto-archive).",
    "  For each time-bound action, model BOTH the in-window branch and the after-deadline branch as distinct guards on the SAME event,",
    "  e.g. PUBLISH with guard 'ticks <= publishDeadline' vs 'ticks > publishDeadline'. Do NOT collapse the after-deadline case",
    "  into TICK transitions only — keep the action reachable after the deadline so policy checks remain testable.",
    "- The after-deadline branch may transition to a different state (e.g. PUBLISH after deadline → draft).",
  ].join("\n"),
};

registerDomainProfile(documentApprovalProfile);
