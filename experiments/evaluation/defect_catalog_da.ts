/** 문서 승인 워크플로 SUT 에 주입된 결함 (scenario 2). */
export interface DefectEntry {
  id: string;
  requirement_id: string;
  description: string;
  trigger_hint: string;
}
export const DEFECT_CATALOG_2: DefectEntry[] = [
  {
    id: "BUG-A1",
    requirement_id: "R4",
    description: "MAX_REJECTS 가 99 (정책 3). 3회 반려 후 managerReview 가야 하나 draft 유지.",
    trigger_hint: "REQUEST_REVIEW → REJECT × 3 → REQUEST_REVIEW 반복",
  },
  {
    id: "BUG-A2",
    requirement_id: "R7",
    description: "PUBLISH 시 deadline 검증 누락. 만료된 pendingPublish 도 publish 됨.",
    trigger_hint: "REQUEST_REVIEW → APPROVE → (TICK to past deadline) → PUBLISH",
  },
];
