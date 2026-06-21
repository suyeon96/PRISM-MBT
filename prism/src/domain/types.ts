/**
 * DomainProfile — PRISM 의 도메인-agnostic 약속.
 *
 * S (Simulate) 와 M (Matrix) 단계는 도메인에 대한 직접 의존을 가지면 안 된다.
 * 모든 도메인 종속 로직 (SUT 어댑터, canonical alias, defect catalog, defect signature)
 * 은 DomainProfile 한 객체로 흡수되고, registry 로 lookup 한다.
 *
 * 외부 사용자가 자기 도메인을 PRISM 에 붙이려면 DomainProfile 을 구현해서
 * registerDomainProfile() 로 등록하면 된다 — 코어 파일을 수정할 필요 없음.
 */

export interface DefectEntry {
  id: string;
  requirement_id: string;
  description: string;
  trigger_hint: string;
}

export interface SUTRunResult {
  final: { status: string };
  trace: string[];
}

export interface DomainProfile {
  /** feature 키. manifest.json 의 "feature" 와 일치. e.g. "password/reset" */
  feature: string;

  /**
   * 자연어 spec 파일의 절대 경로. parse 단계에서 LLM 에 주입된다.
   * 외부 사용자는 자기 도메인의 spec.md 경로를 여기 박는다.
   */
  specPath: string;

  /**
   * SUT 어휘로 정규화된 이벤트 이름 집합.
   * canonical 매핑 후 이 set 에 속하지 않는 이벤트는 SUT 실행에서 drop 된다.
   */
  knownEvents: ReadonlySet<string>;

  /**
   * canonical alias 사전. LLM 이 만든 자유 명명을 SUT 어휘로 정규화한다.
   * 매핑 실패 시 원문 그대로 둔다 (drop 처리는 simulate 에서).
   */
  canonical: {
    states: Record<string, readonly string[]>;
    events: Record<string, readonly string[]>;
  };

  /**
   * 정규화된 event 이름 목록을 SUT 에 실행하고 trace 를 돌려준다.
   * 도메인별 어댑터를 wrap 한다.
   */
  runPathOnSUT(events: readonly string[]): SUTRunResult;

  /** 주입된 결함 카탈로그 (ground truth). detection rate 계산용. */
  defectCatalog: readonly DefectEntry[];

  /**
   * mismatch 가 발생했을 때, 어느 BUG 시그너처에 해당하는지 추측한다.
   * 매칭되지 않으면 null — silent fall-through 대신 명시적 unknown 으로 처리한다.
   */
  hypothesizeDefect(
    events: readonly string[],
    expected: string,
    actual: string,
  ): string | null;

  /**
   * (선택) fsmGenerator (R 단계) 의 시스템 프롬프트에 주입할 SUT 어휘 힌트.
   * LLM 이 SUT 와 정합한 어휘로 FSM 을 그리도록 유도한다.
   */
  sutEventHints?: string;

  /**
   * (선택) SUT 의 정책 임계값. LLM-FSM 의 guard 텍스트가 `> publishDeadline` 처럼
   * 변수명으로 임계를 표현했을 때, integrate.ts 의 boundary expansion 이 변수명을
   * 정수로 풀어 path 를 생성한다. e.g. `{ publishDeadline: 7, MAX_REJECTS: 3 }`.
   *
   * 외부 사용자가 자기 SUT 의 정책을 명시 — 결함 SUT 의 잘못된 값이 아니라
   * **올바른** 정책 값을 적는다 (FSM 의 예상 동작이 그것에 정합).
   */
  policyValues?: Record<string, number>;

  /**
   * (선택) 정책 변수명 → 그 변수를 누적시키는 event 이름.
   * boundary expansion 의 cycle 을 정확히 구성하기 위해 사용된다.
   * e.g. `{ publishDeadline: "TICK", rejectCount: "REJECT" }`.
   *
   * 미지정 시 boundary expansion 은 self-loop 의 동일 event 만 cycle 후보로 본다.
   */
  counterEvents?: Record<string, string>;
}
