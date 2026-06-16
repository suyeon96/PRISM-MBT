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
]);

const STATE_ALIASES = {
  draft: ["draft", "initial", "start", "editing", "new"],
  inReview: ["inreview", "reviewing", "review", "underreview", "pendingreview"],
  managerReview: ["managerreview", "escalated", "managerpending", "supervisorreview"],
  pendingPublish: ["pendingpublish", "approved", "readyforpublish", "publishready", "awaitingpublish"],
  published: ["published", "live", "released", "active"],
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

function runPathOnSUT(events: readonly string[]): SUTRunResult {
  const daEvents: DAEvent[] = events.map((t) => ({ type: t } as DAEvent));
  const { trace, final } = baselineRunPathOnSUT(daEvents);
  return { trace, final: { status: final.status } };
}

function hypothesizeDefect(
  events: readonly string[],
  expected: string,
  actual: string,
): string | null {
  // BUG-A1: REJECT 3회 이상인데도 managerReview 로 escalate 안 됨 (draft 유지)
  const rejectCount = events.filter((e) => e === "REJECT").length;
  if (rejectCount >= 3 && expected === "managerReview" && actual !== "managerReview") {
    return "BUG-A1";
  }
  // BUG-A2: deadline 경과 후 PUBLISH 실행했는데도 SUT 가 막지 못함 (published 상태)
  if (events.includes("PUBLISH_AFTER_EXPIRY") && expected === "draft" && actual === "published") {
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
