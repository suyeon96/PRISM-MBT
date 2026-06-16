/**
 * Baseline1 reference FSM — 문서 승인 워크플로 (scenario 2).
 *
 * 사람 정책 결정 (ambiguity 해소):
 *   AMB-A1 (MAX_REJECTS): 3회
 *   AMB-A2 (ARCHIVE):     30일
 *   AMB-A3 (PUBLISH 만료): 7일
 *   AMB-A4 (편집 가능):    draft 만
 */
import { createMachine, assign } from "xstate";

export interface DAContext { rejectCount: number }
export type DAEvent =
  | { type: "REQUEST_REVIEW" }
  | { type: "APPROVE" }
  | { type: "REJECT" }
  | { type: "PUBLISH" }
  | { type: "PUBLISH_EXPIRED" }
  | { type: "PUBLISH_AFTER_EXPIRY" }
  | { type: "MANAGER_APPROVE" }
  | { type: "MANAGER_REJECT" }
  | { type: "ARCHIVE_TIMEOUT" };

export const docApprovalMachine = createMachine({
  id: "docApproval",
  initial: "draft",
  types: {} as { context: DAContext; events: DAEvent },
  context: { rejectCount: 0 },
  states: {
    draft: {
      on: {
        REQUEST_REVIEW: { target: "inReview" },
      },
    },
    inReview: {
      on: {
        APPROVE: { target: "pendingPublish", actions: assign({ rejectCount: 0 }) },
        REJECT: [
          { guard: ({ context }) => context.rejectCount + 1 >= 3, target: "managerReview", actions: assign({ rejectCount: ({ context }) => context.rejectCount + 1 }) },
          { target: "draft", actions: assign({ rejectCount: ({ context }) => context.rejectCount + 1 }) },
        ],
      },
    },
    pendingPublish: {
      on: {
        PUBLISH: "published",
        PUBLISH_EXPIRED: { target: "draft", actions: assign({ rejectCount: 0 }) },
        PUBLISH_AFTER_EXPIRY: { target: "draft", actions: assign({ rejectCount: 0 }) },
      },
    },
    managerReview: {
      on: {
        MANAGER_APPROVE: { target: "pendingPublish", actions: assign({ rejectCount: 0 }) },
        MANAGER_REJECT: { target: "draft", actions: assign({ rejectCount: 0 }) },
      },
    },
    published: {
      on: { ARCHIVE_TIMEOUT: "archived" },
    },
    archived: { type: "final" },
  },
});
