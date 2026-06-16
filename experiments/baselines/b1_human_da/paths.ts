/** 문서 승인 path 생성 (XState getShortestPaths + getSimplePaths + 보강). */
import { getShortestPaths, getSimplePaths } from "@xstate/graph";
import { docApprovalMachine, type DAEvent } from "./machine.ts";

const ALL: DAEvent[] = [
  { type: "REQUEST_REVIEW" },
  { type: "APPROVE" },
  { type: "REJECT" },
  { type: "PUBLISH" },
  { type: "PUBLISH_EXPIRED" },
  { type: "PUBLISH_AFTER_EXPIRY" },
  { type: "MANAGER_APPROVE" },
  { type: "MANAGER_REJECT" },
  { type: "ARCHIVE_TIMEOUT" },
];

export interface GenPath { id: string; events: DAEvent[]; expected: string }

export function generatePaths(): GenPath[] {
  const shortest = getShortestPaths(docApprovalMachine, { events: ALL });
  const simple = getSimplePaths(docApprovalMachine, { events: ALL });
  const seen = new Set<string>();
  const out: GenPath[] = [];
  const KNOWN = new Set(ALL.map((e) => e.type));
  let i = 0;
  for (const p of [...shortest, ...simple]) {
    const evs = p.steps.map((s) => s.event as DAEvent).filter((e) => KNOWN.has(e.type));
    if (evs.length === 0) continue;
    const key = evs.map((e) => e.type).join("|") + "::" + String(p.state.value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `D${++i}`, events: evs, expected: String(p.state.value) });
  }
  // 보강: 3회 REJECT → managerReview, PUBLISH_EXPIRED, ARCHIVE_TIMEOUT
  const sup: Array<{ events: DAEvent[]; expected: string }> = [
    { events: [{ type: "REQUEST_REVIEW" }, { type: "REJECT" }, { type: "REQUEST_REVIEW" }, { type: "REJECT" }, { type: "REQUEST_REVIEW" }, { type: "REJECT" }], expected: "managerReview" },
    { events: [{ type: "REQUEST_REVIEW" }, { type: "APPROVE" }, { type: "PUBLISH_EXPIRED" }], expected: "draft" },
    { events: [{ type: "REQUEST_REVIEW" }, { type: "APPROVE" }, { type: "PUBLISH_AFTER_EXPIRY" }], expected: "draft" },
    { events: [{ type: "REQUEST_REVIEW" }, { type: "APPROVE" }, { type: "PUBLISH" }, { type: "ARCHIVE_TIMEOUT" }], expected: "archived" },
  ];
  for (const s of sup) {
    const key = s.events.map((e) => e.type).join("|") + "::" + s.expected;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `D${++i}`, events: s.events, expected: s.expected });
  }
  return out;
}
