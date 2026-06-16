import { initial, POLICY, reduce, type SUTEvent, type SUTState } from "../../domains/document-approval/sut.ts";
import type { DAEvent } from "./machine.ts";

function adapt(state: SUTState, ev: DAEvent, now: number): { sutEvent: SUTEvent; advanceMs: number } {
  switch (ev.type) {
    case "REQUEST_REVIEW": return { sutEvent: { type: "REQUEST_REVIEW", now }, advanceMs: 1000 };
    case "APPROVE": return { sutEvent: { type: "APPROVE", now }, advanceMs: 1000 };
    case "REJECT": return { sutEvent: { type: "REJECT", now }, advanceMs: 1000 };
    case "PUBLISH": return { sutEvent: { type: "PUBLISH", now }, advanceMs: 1000 };
    case "MANAGER_APPROVE": return { sutEvent: { type: "MANAGER_APPROVE", now }, advanceMs: 1000 };
    case "MANAGER_REJECT": return { sutEvent: { type: "MANAGER_REJECT", now }, advanceMs: 1000 };
    case "PUBLISH_EXPIRED": {
      const dl = state.publishDeadline ?? now;
      return { sutEvent: { type: "TICK", now: dl + 1 }, advanceMs: POLICY.PUBLISH_WINDOW_MS + 2 };
    }
    case "PUBLISH_AFTER_EXPIRY": {
      const dl = state.publishDeadline ?? now;
      return { sutEvent: { type: "PUBLISH", now: dl + 1 }, advanceMs: POLICY.PUBLISH_WINDOW_MS + 2 };
    }
    case "ARCHIVE_TIMEOUT": {
      const at = state.archiveAt ?? now;
      return { sutEvent: { type: "TICK", now: at + 1 }, advanceMs: POLICY.ARCHIVE_AFTER_MS + 2 };
    }
  }
}

export function runPathOnSUT2(events: DAEvent[]): { final: SUTState; trace: string[] } {
  let state = initial();
  let now = 1_700_000_000_000;
  const trace = [state.status];
  for (const ev of events) {
    const { sutEvent, advanceMs } = adapt(state, ev, now);
    state = reduce(state, sutEvent);
    now += advanceMs;
    trace.push(state.status);
  }
  return { final: state, trace };
}
