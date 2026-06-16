# /fdd:eval:traceability — Render Traceability & Evidence

> `pipeline/{feature}/` 의 stage 1-4 산출물을 모아 `5_traceability.md` 를 생성합니다.
> 헌법 §7 의 5번째 Agent (EvidenceCollector) 에 해당하는 commands 측 진입점입니다.
> Requirement ↔ FSM transition ↔ Test path ↔ Defect 체인을 한 markdown 에 정리합니다.

## Input

`$ARGUMENTS` — (선택) feature key (예: `trial/subject/enroll`) 또는 FSM 파일 경로. 생략 시 대화형으로 선택.

Examples:
```
/fdd:eval:traceability                                              # 대화형 선택
/fdd:eval:traceability trial/subject/enroll                         # feature key
/fdd:eval:traceability specs/trial/subject/enroll.machine.yaml     # FSM 파일 경로 (자동 변환)
```

---

## Steps

### Step 1: Resolve Feature

**`$ARGUMENTS`가 있는 경우:**
- `specs/`로 시작하고 `.machine.yaml`로 끝나면 prefix/suffix를 제거하여 feature key로 변환
- 그 외에는 그대로 feature key로 사용

**`$ARGUMENTS`가 없는 경우 — 대화형 선택:**

`pipeline/` 하위에서 `manifest.json` 이 있는 모든 디렉토리를 feature 후보로 나열한다.

```bash
find pipeline -name manifest.json | sed 's|^pipeline/||; s|/manifest.json$||' | sort
```

manifest 가 하나도 없으면 중단한다:
> "pipeline 산출물이 없습니다. `/fdd:plan:spec` 부터 실행하세요."

목록을 출력하고 번호로 선택받는다:

```
Evidence 대상 feature 목록:

  [ 1]  trial/subject/enroll      (stages: 1_analysis, 2_fsm, 3_test_plan, 4a_be_execution)
  [ 2]  trial/visit/schedule      (stages: 1_analysis, 2_fsm)          ← 미완성
  [ 3]  safety/adverse/report     (stages: 1-4 + 5_evidence)           ← 이미 생성됨 (덮어쓰기)

번호 입력:
```

각 항목의 stages 표기는 `manifest.json` 의 `stages` 키에서 직접 도출한다.

### Step 2: Verify Prerequisites

선택된 feature 의 `pipeline/{feature}/` 에서 다음 파일이 모두 존재해야 한다:

- `manifest.json`
- `1_analysis.json`
- `2_fsm.json`
- `3_test_plan.json`
- `4a_be_execution.json` 또는 `4b_fe_execution.json` (둘 다 있으면 union)

누락된 파일이 있으면 어떤 stage 가 비어있는지 표로 출력하고 중단한다:

```
Pipeline 미완성 — 다음 stage 가 누락되었습니다:

  ❌ 4a_be_execution.json   → `/fdd:gen:be specs/{...}.machine.yaml` 실행 필요
  ❌ 4b_fe_execution.json   → (FE+BE 모드인 경우) `/fdd:gen:fe ...` 실행 필요

stage 누락 시에는 traceability 가 incomplete 한 상태로 생성되지 않습니다.
```

### Step 3: Run Traceability

```bash
echo '{"feature":"<feature-key>"}' | npx tsx scripts/pipeline/cli.ts traceability
```

CLI 가 내부적으로 수행:
1. `pipeline/{feature}/{1_analysis,2_fsm,3_test_plan}.json` 로드
2. `4a_be_execution.json` / `4b_fe_execution.json` 중 존재하는 파일을 로드. 둘 다면 `results` 와 `defects_detected` union (`pass_rate` 는 재계산)
3. `manifest.json` 에서 `fsm_attempts`, `total_cost_usd` 추출
4. `agents/evidenceCollector.renderTraceability(artifacts)` 호출 — 6개 섹션 markdown 생성:
   - Spec analysis (requirements / ambiguities / resolved assumptions)
   - FSM (states / events / transitions / initial / finals)
   - Coverage (path count / transition coverage / states covered)
   - Requirement ↔ Tests matrix
   - Defect detection (DEFECT_CATALOG vs `exec.defects_detected`)
   - Failing paths (mismatch 경로 + hypothesized BUG)
5. `emit-evidence` 로 `5_traceability.md` 출력 + `manifest.stages["5_evidence"]` 추가

CLI 가 stdout 에 다음 JSON 을 반환한다:

```jsonc
{
  "written": ["pipeline/{feature}/5_traceability.md"],
  "manifest_path": "pipeline/{feature}/manifest.json",
  "summary": {
    "requirements": <n>, "ambiguities": <n>,
    "states": <n>, "transitions": <n>,
    "paths": <n>, "transition_coverage": <0..1>,
    "defects_detected": ["BUG-1", ...],
    "pass_rate": <0..1>,
    "fsm_attempts": <n>,
    "total_cost_usd": <usd>
  }
}
```

### Step 4: Print Summary

`summary` 를 한눈에 보이는 표로 출력한다:

```
Evidence 생성 완료 — pipeline/{feature}/5_traceability.md

  Requirements:          {n}
  Ambiguities flagged:   {n}
  FSM:                   {states} states / {transitions} transitions  (attempts: {fsm_attempts})
  Test paths:            {paths}      transition coverage: {pct}%
  Defects detected:      {detected.length}/{DEFECT_CATALOG total}     {detected.join(", ") | "(none)"}
  Path pass rate:        {pct}%
  Total LLM cost:        ${total_cost_usd}

다음 단계:
  cat pipeline/{feature}/5_traceability.md
  ※ 결함 미탐지 또는 coverage < 100% 인 경우 FSM/AC 보강 후 plan:spec 부터 재실행 권장
```

---

## Output

`pipeline/{feature}/5_traceability.md` — Requirement ↔ FSM ↔ Tests ↔ Defects 체인 6 섹션
`pipeline/{feature}/manifest.json` — `stages["5_evidence"]` 항목 추가

---

## Constraints

- 이 커맨드는 `pipeline/{feature}/` 의 산출물만 사용한다 — `specs/` 또는 SUT 코드를 직접 읽지 않는다 (stage 분리 원칙)
- stage 1-4 중 하나라도 빠지면 traceability 를 생성하지 않는다 — incomplete 한 markdown 으로 비교가 왜곡되는 것을 막는다
- `4a` 와 `4b` 가 둘 다 있으면 results 를 union 하고 `pass_rate` 를 재계산한다 — 어느 한 쪽만 사용하면 detection 통계가 누락된다
- `fsm_attempts` 는 `manifest.stages["2_fsm"].attempts` 를 SSOT 로 한다 — saga 흔적 (`2_attempts/`) 은 forensic 용
- LLM 호출 없음. 결정론적 algorithmic stage 다.
- 도메인-특화 6지표 비교 (`evaluation/metrics.ts`) 는 별도 커맨드에서 다룬다 (이 커맨드는 traceability 까지)
