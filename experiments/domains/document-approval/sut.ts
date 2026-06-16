/**
 * System Under Test #2 — 문서 승인 워크플로.
 * 의도적으로 결함 2건 주입 (BUG-A1, BUG-A2).
 */

export type Status = "draft" | "inReview" | "pendingPublish" | "published" | "archived" | "managerReview";

export interface SUTState {
  status: Status;
  rejectCount: number;
  publishDeadline: number | null;
  archiveAt: number | null;
}

export type SUTEvent =
  | { type: "REQUEST_REVIEW"; now: number }
  | { type: "APPROVE"; now: number }
  | { type: "REJECT"; now: number }
  | { type: "PUBLISH"; now: number }
  | { type: "EDIT"; now: number }
  | { type: "MANAGER_APPROVE"; now: number }
  | { type: "MANAGER_REJECT"; now: number }
  | { type: "TICK"; now: number };

export const POLICY = {
  MAX_REJECTS: 3,
  PUBLISH_WINDOW_MS: 7 * 24 * 60 * 60 * 1000,
  ARCHIVE_AFTER_MS: 30 * 24 * 60 * 60 * 1000,
};

export function initial(): SUTState {
  return { status: "draft", rejectCount: 0, publishDeadline: null, archiveAt: null };
}

export function reduce(state: SUTState, event: SUTEvent): SUTState {
  // 자동 처리는 TICK 시점에만. PUBLISH/EDIT 등 다른 event 와 분리.
  if (event.type === "TICK") {
    if (state.status === "pendingPublish" && state.publishDeadline !== null && event.now >= state.publishDeadline) {
      return { ...state, status: "draft", publishDeadline: null };
    }
    if (state.status === "published" && state.archiveAt !== null && event.now >= state.archiveAt) {
      return { ...state, status: "archived", archiveAt: null };
    }
    return state;
  }
  switch (event.type) {
    case "REQUEST_REVIEW":
      if (state.status === "draft") return { ...state, status: "inReview" };
      return state;
    case "APPROVE":
      if (state.status === "inReview") {
        return { ...state, status: "pendingPublish", publishDeadline: event.now + POLICY.PUBLISH_WINDOW_MS, rejectCount: 0 };
      }
      if (state.status === "managerReview") {
        return { ...state, status: "pendingPublish", publishDeadline: event.now + POLICY.PUBLISH_WINDOW_MS, rejectCount: 0 };
      }
      return state;
    case "REJECT": {
      if (state.status !== "inReview") return state;
      // BUG-A1: MAX_REJECTS 가 99로 잘못 설정됨 (정책은 3). escalation 안 됨.
      const BUGGY_MAX = 99;
      const next = state.rejectCount + 1;
      if (next >= BUGGY_MAX) {
        return { ...state, status: "managerReview", rejectCount: next };
      }
      return { ...state, status: "draft", rejectCount: next };
    }
    case "PUBLISH": {
      if (state.status !== "pendingPublish") return state;
      // BUG-A2: 만료 검증 누락. publishDeadline 지났어도 publish 됨.
      // const expired = state.publishDeadline !== null && event.now > state.publishDeadline;
      // if (expired) return { ...state, status: "draft", publishDeadline: null };
      return { ...state, status: "published", publishDeadline: null, archiveAt: event.now + POLICY.ARCHIVE_AFTER_MS };
    }
    case "EDIT":
      // 편집 가능: draft 만. 그 외는 무시.
      if (state.status === "draft") return state;
      return state;
    case "MANAGER_APPROVE":
      if (state.status === "managerReview") {
        return { ...state, status: "pendingPublish", publishDeadline: event.now + POLICY.PUBLISH_WINDOW_MS, rejectCount: 0 };
      }
      return state;
    case "MANAGER_REJECT":
      if (state.status === "managerReview") return { ...state, status: "draft" };
      return state;
  }
}
