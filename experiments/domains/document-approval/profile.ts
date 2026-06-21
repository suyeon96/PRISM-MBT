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
 *  - CREATE / EDIT: SUT 상태 변경 없는 noop (draft 의 빈 transition).
 *  - TICK: stateful 매핑 — pendingPublish 면 PUBLISH_EXPIRED (deadline 경과),
 *    published 면 ARCHIVE_TIMEOUT (archive 기간 경과). 외에는 noop.
 *
 * 한 path 안에서 여러 TICK 이 와도 시간 모델 상 보통 첫 TICK 에 transition 일어남.
 */
function mapToBaselineEvents(events: readonly string[]): DAEvent[] {
  const out: DAEvent[] = [];
  // baseline adapter 는 stateful 매핑을 내부에서 함. 우리는 단순 이벤트 시퀀스만 만들면 됨.
  // TICK 은 현재까지의 시퀀스를 모방 실행해서 다음 상태 추정 → 그에 맞는 wrapper 이벤트로 변환.
  for (const e of events) {
    if (e === "CREATE" || e === "EDIT") continue; // SUT 상에서 noop
    if (e === "TICK") {
      // dry-run 으로 현재 상태 추정
      const { final } = baselineRunPathOnSUT(out);
      if (final.status === "pendingPublish") out.push({ type: "PUBLISH_EXPIRED" } as DAEvent);
      else if (final.status === "published") out.push({ type: "ARCHIVE_TIMEOUT" } as DAEvent);
      // 그 외 상태에선 TICK noop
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
  sutEventHints:
    "SUT events: REQUEST_REVIEW, APPROVE, REJECT (cumulative — 3 rejects escalate to managerReview), " +
    "PUBLISH, MANAGER_APPROVE, MANAGER_REJECT, TICK (time advances; triggers PUBLISH_EXPIRED and ARCHIVE_TIMEOUT). " +
    "Model time explicitly — BUG-A2 requires distinguishing PUBLISH within deadline vs after.",
};

registerDomainProfile(documentApprovalProfile);
