# /fdd:plan:review — IA & FSM Review

> IA와 FSM을 전체적으로 검토합니다. 파일은 수정하지 않습니다.
> 누락된 기획, 논리적 결함, story 추적 가능성, FSM 간 의존성 문제를 찾아 handoff 커맨드로 제시합니다.

## Input
`$ARGUMENTS` — (선택) 검토 범위 지정. 생략하면 전체 검토.

Examples:
```
/fdd:plan:review                                          # 전체 검토
/fdd:plan:review specs/trial/subject/                     # 특정 Domain/Module만
/fdd:plan:review specs/trial/subject/enroll.machine.yaml  # 특정 FSM만
```

---

## Steps

### Step 1: Load Context

다음 파일들을 읽는다:
- `specs/overview.md` — 프로젝트 컨텍스트 (없으면 중단: `/fdd:plan:init` 먼저 실행)
- `$ARGUMENTS` 범위 내 모든 `*.machine.yaml`

FSM 현황을 파악하여 **현재 단계**를 결정한다:

| 단계 | 조건 | 활성 체크 |
|------|------|----------|
| IA 단계 | complete 0개 (전체 placeholder) | Step 2, 3만 실행 |
| 혼합 단계 | complete 1개 이상, placeholder 남음 | Step 2, 3, 4 실행 |
| 완료 단계 | 전체 complete | Step 2, 4만 실행 |

**단계별 제약:**
- IA 단계: `gen:*` 명령어를 절대 제안하지 않는다. `fdd.api: []`는 정상이며 결함이 아니다.
- IA/혼합 단계: placeholder FSM의 `fdd.api`가 비어있어도 WARNING/ERROR를 내지 않는다.

### Step 2: IA-Level Review

전체 IA 구조를 검토한다.

**Completeness checks:**
- overview.md의 scope와 실제 feature 목록이 일치하는가?
- 명백히 누락된 feature가 있는가? (예: create만 있고 list/delete가 없는 경우)
- 각 Actor가 최소 1개 feature를 트리거하는가?
- Domain/Module 구조가 논리적으로 분리되어 있는가?

**Consistency checks:**
- Feature 이름이 snake_case로 일관성 있게 명명되어 있는가?
- overview.md의 Actor 목록과 FSM의 `fdd.actors`가 일치하는가?
- overview.md의 Domain terms가 FSM state/event 이름에 반영되어 있는가?

### Step 3: Placeholder FSM Review

각 `fdd.status: placeholder` FSM을 검토한다.

**Story 품질 checks:**
- `fdd.stories`가 비어있거나 단순 문자열로 작성되어 있는가? (구조화 필요)
- 각 story에 `actor` + `action` + `expected` 가 모두 있는가?
- happy path story가 1개 이상 있는가?
- 실패/엣지 케이스 story가 1개 이상 있는가?
- `fdd.actors`가 지정되어 있는가?
- `fdd.integrations`가 있는 경우, 해당 외부 시스템이 overview.md에 언급되어 있는가?
- `draft_notes`에 미해결 항목이 있는가?
- spec을 진행하기에 충분히 구체적인가?

### Step 4: Complete FSM Review

각 `fdd.status: complete` FSM을 검토한다.

**Logic checks:**
- **Reachability**: 모든 state가 initial state에서 도달 가능한가?
- **Deadlock**: final이 아닌 state에 outgoing transition이 없는가?
- **State count**: 15개 이하인가?

**Story traceability checks** — 검증 가능한 기획의 핵심:
- 모든 story에 `path` 필드가 있는가?
- 모든 story에 `ac` 필드가 1개 이상 있는가?
- `path`가 실제 FSM에 존재하는 유효한 전이 경로인가?
- FSM에 존재하는 경로 중 어떤 story에도 매핑되지 않은 경로가 있는가? (dead path — 테스트 안 됨)
- `ac` 항목이 검증 가능한 형태인가? (HTTP status, 필드값 등 — "성공한다" 같은 모호한 표현 금지)

**Naming checks:**
- State names: `snake_case`인가?
- Event names: `SCREAMING_SNAKE_CASE`인가?
- Guard names: `camelCase`인가?

**API checks:**
- `fdd.api` 경로가 RESTful 규칙을 준수하는가? (소문자, 하이픈 구분) — 단, RFC 또는 업계 표준이 대소문자를 명시하는 경로(예: SCIM의 `/Users`, `/Groups`)는 예외 허용
- 동일 endpoint를 여러 FSM에서 중복 사용하는 경우가 있는가?

### Step 5: Wireframe Review (FE+BE only)

`{feature}.wireframe.yaml`이 존재하는 경우 다음을 검증한다.

**Element Coverage** (L1):
- `ui_spec.yaml`의 모든 `testId`/`field` element가 wireframe에 `ui_spec_ref`로 존재하는가?
- 누락 → ERROR

**State Visual Coverage** (L1):
- `ui_spec.yaml`의 모든 `fsm_states`가 wireframe의 `state_visuals`에 존재하는가?
- 누락 → ERROR

**Component Name** (L1):
- 모든 `component` 값이 `guidelines/fe/wireframe.md`의 grebob 카탈로그에 존재하는가?
- 미등록 → ERROR

**Props Validation** (L1):
- 각 element의 props가 해당 컴포넌트 카탈로그의 허용 값에 일치하는가?
- required props가 존재하는가?
- 위반 → ERROR

**Frame Ref** (L1):
- `frame_ref`가 `specs/_shared/frames/` 내 실존 프레임 `frame_id`와 일치하는가?
- 불일치 → ERROR

**Frame Navigation Route Coverage** (L1):
- frame navigation의 `path`가 실제 ui_spec route와 일치하는가?
- 불일치 → WARNING

**Frame Visibility Roles** (L2):
- navigation visibility의 `roles`가 `overview.md` actors와 일치하는가?
- 불일치 → WARNING

### Step 6: Cross-FSM Dependency Review

FSM 간 의존성을 검토한다.

**Dependency checks:**
- story의 `precondition`에서 다른 FSM의 terminal state를 참조하는 경우를 식별한다
  - 예: `visit/schedule`의 precondition이 "subject is ENROLLED" → `subject/enroll`에 의존
- 의존 대상 FSM이 `fdd.status: complete`인가? (placeholder면 의존 FSM을 먼저 spec해야 함)
- 의존 관계가 순환하는 경우가 있는가?

**Authorization checks:**
- Actor가 해당 feature를 실행할 권한이 FSM의 guard에 명시되어 있는가?
  - 예: `Admin`만 할 수 있는 작업인데 guard에 `hasAdminRole` 같은 조건이 없는 경우
- 복수의 Actor가 같은 feature를 트리거하는 경우, 권한 분기가 FSM에 표현되어 있는가?

### Step 7: Print Findings

심각도별로 분류하여 출력한다. 각 항목에 handoff 커맨드를 포함한다.

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  IA & FSM Review Results
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[ERROR] 즉시 수정 필요 — spec 진행 전 해결
────────────────────────────────────
  specs/trial/subject/enroll.machine.yaml
  ✗ Deadlock: 'processing' state에 outgoing transition 없음
  → /fdd:plan:spec specs/trial/subject/enroll.machine.yaml

  specs/trial/visit/schedule.machine.yaml
  ✗ Story traceability: story [2]의 path "idle → confirmed"가 FSM에 존재하지 않음
  → /fdd:plan:spec specs/trial/visit/schedule.machine.yaml

[WARNING] 권장 수정 — 테스트 커버리지·기획 누락 가능성
────────────────────────────────────
  specs/trial/subject/enroll.machine.yaml
  ✗ Dead path: "idle → enrolling → failed → idle" 경로가 어떤 story에도 매핑되지 않음
    → 이 경로는 gen:scenario가 테스트 케이스를 생성하지만 AC가 없어 검증 불가
  → /fdd:plan:spec specs/trial/subject/enroll.machine.yaml  (story 추가 또는 path 제거)

  specs/trial/subject/
  ✗ 누락 가능성: 'withdraw' feature — 피험자 탈퇴 처리가 없음
  → /fdd:plan:amend add trial/subject/withdraw

  specs/trial/visit/schedule.machine.yaml
  ✗ Cross-FSM dependency: precondition "subject is ENROLLED"이 있으나
    specs/trial/subject/enroll.machine.yaml이 아직 placeholder
  → /fdd:plan:spec specs/trial/subject/enroll.machine.yaml 먼저 진행

  specs/safety/adverse/report.machine.yaml
  ✗ Authorization: Actor 'Researcher'와 'Monitor' 모두 report를 트리거하지만
    권한 분기 guard가 FSM에 없음
  → /fdd:plan:spec specs/safety/adverse/report.machine.yaml  (guard 추가)

[INFO] 참고 사항
────────────────────────────────────
  specs/safety/adverse/report.machine.yaml
  ℹ placeholder: draft_notes에 미해결 항목 있음 — spec 전 확인 권장
    uncertain stories: 2개
  → /fdd:plan:spec specs/safety/adverse/report.machine.yaml

  specs/overview.md
  ℹ Actor 'Monitor'가 FSM에 등장하지만 Main Actors 목록에 없음
  → overview.md 업데이트 권장

Summary:
  ERROR   {n}개 — 반드시 해결
  WARNING {n}개 — 테스트 커버리지·기획 누락 가능성
  INFO    {n}개 — 참고
  OK      {n}개 — 이상 없음

Story traceability:
  complete FSM {n}개 중
    모든 story에 path + ac 있음: {n}개
    path 또는 ac 누락:           {n}개  ← WARNING 이상
    dead path (story 없는 경로): {n}개  ← WARNING
```

### Step 8: Suggested Next Actions

현재 단계에 맞는 다음 행동만 제안한다:

```
Suggested actions:

  [IA 단계 — placeholder만 있을 때]
  (IA 구조 변경이 필요한 경우)
  /fdd:plan:amend add {feature}

  (구조적 누락이 많아 재설계가 필요한 경우)
  /fdd:plan:init {재구성된 설명}

  (IA가 충분하면 — 아키텍처 결정이 필요한 draft_notes 항목을 먼저 정리한 뒤)
  /fdd:plan:spec     ← 다음 단계로 진행

  [혼합/완료 단계 — complete FSM이 있을 때]
  (ERROR가 있는 경우 — 먼저 해결)
  /fdd:plan:spec specs/{d1}/{d2}/{feature}.machine.yaml

  (Cross-FSM dependency 순서가 있는 경우)
  순서: {fsm-a} → {fsm-b} → {fsm-c}

  (모든 FSM이 complete이고 이상 없는 경우)
  → gen 단계로 진행하세요 (순서 준수):

  [BE-only]
     1. /fdd:gen:api      specs/{d1}/{d2}/{feature}.machine.yaml  — OpenAPI 계약 정의
     2. /fdd:gen:scenario specs/{d1}/{d2}/{feature}.machine.yaml  — 완전한 테스트 하네스 생성
        (assertion 포함, TODO 없음 — gen:be 전 결정적 코어 확정)
     3. /fdd:gen:be       specs/{d1}/{d2}/{feature}.machine.yaml  — BE 구현 + E2E 테스트 루프
     4. /fdd:gen:test     specs/{d1}/{d2}/{feature}.machine.yaml  — service layer unit test 생성

  [FE+BE — plan:ui, plan:wireframe을 gen:api 이전에 먼저 실행]
     0. /fdd:plan:ui        specs/{d1}/{d2}/{feature}.machine.yaml  — 컴포넌트 구조 확정
     0.5 /fdd:plan:wireframe specs/{d1}/{d2}/{feature}.machine.yaml  — 시각적 레이아웃 확정 (선택, 권장)
     1. /fdd:gen:api        specs/{d1}/{d2}/{feature}.machine.yaml  — OpenAPI 계약 정의
     2. /fdd:gen:scenario specs/{d1}/{d2}/{feature}.machine.yaml  — API E2E + UI 인터랙션 테스트 생성
        (assertion 포함, TODO 없음)
     3. /fdd:gen:be       specs/{d1}/{d2}/{feature}.machine.yaml  — BE 구현 + E2E 테스트 루프
        /fdd:gen:fe       specs/{d1}/{d2}/{feature}.machine.yaml  — FE 구현 + UI 테스트 루프
     4. /fdd:gen:test     specs/{d1}/{d2}/{feature}.machine.yaml  — service layer unit test 생성
```

---

## Constraints

- 파일을 수정하지 않는다 — 분석과 제안만 한다
- ERROR는 FSM 논리 결함 또는 story path 불일치 — 반드시 명시한다
- WARNING은 dead path, 기획 누락, cross-FSM 의존성, 권한 누락 — 확신 없으면 WARNING으로 분류한다
- Dead path는 반드시 WARNING으로 보고한다 — gen:scenario가 AC 없는 테스트를 생성하기 때문
- `plan:init` handoff는 IA 구조적 재설계가 필요할 때만 제안한다
- `plan:amend` handoff는 특정 기능 추가/변경이 필요할 때 제안한다
- Cross-FSM dependency가 있으면 반드시 권장 spec 순서를 출력한다
