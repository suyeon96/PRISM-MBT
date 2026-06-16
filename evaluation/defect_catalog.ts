/**
 * SUT 에 주입된 결함 목록. baseline 테스트가 잡아내야 할 ground-truth.
 * defect_detection 지표 = 잡힌 BUG id 수 / 전체.
 */
export interface DefectEntry {
  id: string;
  requirement_id: string;
  description: string;
  trigger_hint: string;
}

export const DEFECT_CATALOG: DefectEntry[] = [
  {
    id: "BUG-1",
    requirement_id: "R2",
    description: "토큰 만료 검증 누락. TTL이 지난 토큰도 valid 로 받아준다.",
    trigger_hint: "REQUEST_RESET 후 충분히 큰 시간 경과 → SUBMIT_TOKEN(valid)",
  },
  {
    id: "BUG-2",
    requirement_id: "R4",
    description: "실패 임계값이 잘못됨 (5 대신 99). 5회 실패 시 locked 로 가야 하나 requested 유지.",
    trigger_hint: "REQUEST_RESET → SUBMIT_TOKEN(invalid) x 5",
  },
  {
    id: "BUG-3",
    requirement_id: "R6",
    description: "비밀번호 정책에서 대문자 포함 규칙 검증 누락.",
    trigger_hint: "정상 토큰 통과 후 SUBMIT_PASSWORD(\"password1\") 같은 소문자만 + 숫자",
  },
];
