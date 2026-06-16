# /fdd:plan:spec — Define & Validate FSM

> placeholder FSM을 하나씩 complete FSM으로 정의합니다.
> 인자 없이 실행하면 미완성 FSM 목록을 보여주고 선택하게 합니다.
> 완료 시 story→path 매핑과 AC(Acceptance Criteria)가 FSM YAML에 저장됩니다.

## Input
`$ARGUMENTS` — (선택) FSM 파일 경로. 생략하면 대화형으로 선택.

Examples:
```
/fdd:plan:spec                                            # 대화형 선택
/fdd:plan:spec specs/trial/subject/enroll.machine.yaml   # 직접 지정
```

---

## Steps

### Step 1: Resolve Target File

**`$ARGUMENTS`가 있는 경우:**
지정된 파일을 읽는다. 파일이 없으면 중단하고 경로를 확인하도록 안내한다.

**`$ARGUMENTS`가 없는 경우 — 대화형 선택:**

`specs/` 하위의 모든 `*.machine.yaml`을 읽어 상태별로 분류한다.

placeholder가 없으면 중단한다:
> "모든 FSM이 complete 상태입니다. 새 기능을 추가하려면 `/fdd:plan:amend`를 실행하세요."

placeholder 목록을 출력하고 선택을 받는다:

```
미완성 FSM 목록 (placeholder {n}개 / complete {m}개):

  [ 1]  specs/trial/subject/enroll.machine.yaml
        "피험자 등록 — Researcher가 적격성 검사를 통과한 피험자를 등록"
        stories: 2개 | uncertain: 1개 | draft_notes: "eligibility 기준 미확정"

  [ 2]  specs/trial/subject/withdraw.machine.yaml
        "피험자 탈퇴 — 피험자가 시험에서 자발적으로 탈퇴"
        stories: 1개

  [ 3]  specs/safety/adverse/report.machine.yaml
        "이상반응 보고 — Researcher가 이상반응 사건을 보고"
        stories: 3개 | uncertain: 2개 | draft_notes: "follow-up 흐름 불확실"

  [ 4]  모두 순서대로 진행

어떤 FSM을 정의할까요? (번호 입력):
```

사용자가 번호를 선택하면 해당 파일로 진행한다.
`4` 또는 "모두"를 선택하면 1번부터 순서대로 각 FSM을 완료한 후 다음으로 넘어간다.

### Step 2: Load Context

대상 FSM 파일과 `specs/overview.md`를 읽는다.
`CLAUDE.md`의 `FDD_FE_PROJECT_PATH`를 확인하여 프로젝트 모드를 결정한다:
- **FE/BE 모드**: `FDD_FE_PROJECT_PATH`가 있음 → FSM을 사용자 시나리오 관점으로 설계
- **BE-only 모드**: `FDD_FE_PROJECT_PATH`가 없음 → FSM을 시스템/API 동작 관점으로 설계

프로젝트 컨텍스트(Domain 용어, Actor, 범위)를 파악하여 FSM state/event 이름이 Domain 용어와 일치하도록 맞춘다.

**`fdd.status`에 따라 분기:**

---

### [First Run] fdd.status: placeholder

#### Step 3a: Clarify Before Designing

설계 전에 불명확한 부분을 확인한다.

`uncertain: true`인 story나 `draft_notes`에 미해결 항목이 있으면 사용자에게 질문한다:

```
설계 전 확인이 필요한 항목이 있습니다:

  [?] draft_notes: "eligibility 기준 미확정"
      → eligibility 검사는 시스템이 자동으로 하나요, 사람이 판단하나요?

  [?] story (uncertain): "Researcher가 부적격 피험자를 등록 시도한다"
      → 등록 실패 시 재시도가 가능한가요?

답변을 바탕으로 FSM을 설계합니다. 지금 바로 진행하려면 "스킵"을 입력하세요.
```

#### Step 4a: Design the FSM

사용자 답변과 `fdd.stories`를 바탕으로 완전한 FSM을 설계한다.

설계 원칙:
- 각 state는 명확한 의미를 가진다 (시스템이 무엇을 기다리는가?)
- event는 외부 트리거다 (사용자 액션, API 응답, 시스템 이벤트)
- guard는 전이 조건이다 (boolean 함수)
- state는 15개 이하로 유지한다
- **각 story가 반드시 하나의 FSM 경로로 표현되어야 한다** — story가 경로로 표현 안 되면 FSM을 수정한다

**모드별 State 설계 관점:**

- **BE-only 모드**: state는 서버 처리 단계를 포함할 수 있다
  - 예: `validating` (입력 검증 중), `forwarding` (외부 서비스 호출 중)
  - Story action 관점: "~로 요청을 보낸다", "~를 호출한다"

- **FE/BE 모드**: state는 사용자가 관찰 가능한 상태만 표현한다
  - 예: `form_open` (폼이 열린 상태), `submitting` (제출 처리 중), `done` (완료)
  - 서버 내부 처리 단계(validation, external API call 등)는 state가 아닌 transition 내부 구현으로 처리
  - Story action 관점: "~를 클릭한다", "~를 입력하고 저장한다"
  - FE 개발자는 각 state를 UI 렌더링 조건으로 직접 해석할 수 있어야 한다

Naming conventions:
- State names: `snake_case` (e.g. `idle`, `form_open`, `submitting`, `done`, `failed`)
- Event names: `SCREAMING_SNAKE_CASE` (e.g. `SUBMIT`, `API_SUCCESS`, `API_FAILURE`)
- Guard names: `camelCase` (e.g. `isValidPayload`, `hasPermission`)

`fdd.actors` — 이 기능을 트리거하는 주체 (`specs/overview.md`의 Actor 목록 참조):
```yaml
fdd:
  actors:
    - "Researcher"          # 사람 Actor
    # or
    - "System(IdP)"         # 외부 시스템 Actor
```

`fdd.api` — FSM 전이 중 호출되는 엔드포인트 (method + path만):
```yaml
fdd:
  api:
    - method: POST
      path: /api/subjects
    - method: GET
      path: /api/subjects/{id}
```

설계한 FSM을 Mermaid로 출력하고 확인을 받는다:

```
설계된 FSM입니다:

[mermaid diagram]

API endpoints:
  POST /api/subjects
  GET  /api/subjects/{id}

이대로 진행할까요? 수정할 부분이 있으면 말씀해 주세요. (y / 수정 내용 입력):
```

사용자가 수정을 요청하면 반영 후 다시 보여준다. `y`가 나올 때까지 반복한다.

#### Step 5a: Map Stories → Paths + Define AC

FSM이 확정되면 각 story에 대해 path와 AC를 도출한다.

각 story에 대해:
1. story의 `action`과 `expected`를 기반으로 FSM에서 해당 경로를 찾는다
2. `precondition`: 해당 경로를 진입시키는 guard/조건을 명시한다
3. `path`: 실제 state 전이 경로를 기록한다 (`idle → screening → enrolled`)
4. `ac`: terminal state 도달 시 반드시 참이어야 하는 조건 목록 — **gen:test가 이걸 그대로 assertion으로 사용한다**

AC 작성 기준:
- HTTP status code (e.g. `HTTP 201`, `HTTP 422`)
- 응답 body의 필수 필드 (e.g. `subject.status == 'ENROLLED'`)
- DB/상태 변화 (e.g. `subject.enrolledAt 설정됨`)
- 부정 조건 (e.g. `subject 생성되지 않음`) — 실패 경로에서 중요

story가 어떤 FSM 경로로도 표현되지 않으면 → FSM을 수정하거나 story를 분리한다.

**story.path 형식 규칙 (저장 전 반드시 준수):**
- `fdd-enumerate-paths` 스크립트 출력의 `state_sequence` 값과 완전히 동일한 문자열이어야 한다
- 형식: state 이름을 ` → ` (공백-화살표-공백)로 연결
- state 이름은 FSM states 키와 대소문자까지 동일해야 한다
- 예: `"idle → screening → enrolling → enrolled"`
- 오류 예: `"Idle → Screening"` (대소문자 불일치), `"idle->enrolled"` (구분자 불일치)

```
Story → Path 매핑:

  [1] "Researcher가 적격성 검사를 통과한 피험자를 등록한다"
      precondition: isEligible = true
      path: idle → screening → enrolling → enrolled
      ac:
        - HTTP 201
        - subject.status == 'ENROLLED'
        - subject.enrolledAt 설정됨

  [2] "Researcher가 부적격 피험자를 등록 시도한다"
      precondition: isEligible = false
      path: idle → screen_failed
      ac:
        - HTTP 422
        - subject 생성되지 않음

이 매핑으로 진행할까요? (y / 수정 내용 입력):
```

#### Step 6a: Validate

문제가 있으면 확인 후 수정한다:

1. **Reachability**: 모든 state가 initial state에서 도달 가능한가?
2. **Deadlock**: 나가는 전이가 없는 non-final state가 있는가?
3. **Guard deadlock**: guard가 있는 전이에 fallback(guard 없는 전이)이 없는 경우, guard 실패 시 해당 state에서 빠져나올 수 없다 — 반드시 fallback 전이가 있어야 한다.
   ```yaml
   # 잘못된 예 — KEY_VALID 발생 시 isKeyActive=false면 stuck
   KEY_VALID:
     target: next_state
     guard: isKeyActive

   # 올바른 예 — fallback 추가
   KEY_VALID:
     - target: next_state
       guard: isKeyActive
     - target: error_state   # fallback
   ```
4. **Story coverage**: 모든 story가 FSM 경로로 표현되는가? (path 필드 확인)
5. **AC completeness**: 모든 terminal state에 AC가 1개 이상 있는가?
6. **State count**: 15개 이하인가?
7. **Path format**: 모든 story.path가 다음을 만족하는가?
   - `npx fdd-enumerate-paths {target-file}` 출력의 `state_sequence` 목록에 존재
   - 존재하지 않는 `story.path` → 해당 경로가 FSM에서 도달 불가능
     → **저장하지 않고** story.path 또는 FSM 수정 안내

#### Step 7a: Save as complete

검증 통과 후 `fdd.status: complete`로 변경하여 파일을 저장한다.

`fdd.stories`를 완전한 구조로 업데이트한다:

```yaml
fdd:
  status: complete
  description: "Researcher가 적격성 검사를 통과한 피험자를 등록한다"
  actors:
    - "Researcher"
  stories:
    - actor: "Researcher"
      action: "적격성 검사를 통과한 피험자를 등록한다"
      precondition: "isEligible = true"
      path: "idle → screening → enrolling → enrolled"
      ac:
        - "HTTP 201"
        - "subject.status == 'ENROLLED'"
        - "subject.enrolledAt 설정됨"
    - actor: "Researcher"
      action: "부적격 피험자를 등록 시도한다"
      precondition: "isEligible = false"
      path: "idle → screen_failed"
      ac:
        - "HTTP 422"
        - "subject 생성되지 않음"
  api:
    - method: POST
      path: /api/subjects
id: enroll
initial: idle
states:
  ...
```

---

### [Re-run] fdd.status: complete

#### Step 3b: Show Current FSM

현재 FSM을 Mermaid로 출력하고 story→path 매핑 테이블을 보여준다.

#### Step 4b: Collect Changes

사용자에게 변경 사항을 묻는다:
- 추가할 state/transition이 있는가?
- 수정할 guard 조건이 있는가?
- 제거할 flow가 있는가?
- AC를 수정할 story가 있는가?

사용자가 변경 사항을 제공하면:
1. 변경 전/후 diff를 보여준다
2. 영향받는 story→path 매핑을 업데이트한다
3. 검증을 실행한다
4. `Apply this change? (y/n)` — 확인 후에만 저장한다

---

### Step 8: Emit Pipeline Evidence

> 이 단계는 First Run 의 Step 7a, Re-run 의 Step 4b 가 저장에 성공한 직후 양쪽 모두에 적용된다.
> 산출물을 `pipeline/{feature}/` 에 떨어뜨려 5-Agent 비교 파이프라인에 진입시킨다.

`scripts/pipeline/cli.ts` 를 통해 호출한다. 모든 액션은 JSON 을 stdin 으로 받는다.

```
echo '<payload-json>' | npx tsx scripts/pipeline/cli.ts <action>
```

#### 8-1. 메타데이터 계산

- **feature**: FSM 파일 경로에서 `specs/` prefix 와 `.machine.yaml` suffix 를 제거
  - 예: `specs/trial/subject/enroll.machine.yaml` → `trial/subject/enroll`
- **fsm_source_hash**: `npx tsx scripts/pipeline/cli.ts sha12-file {fsm_source}`
- **mode**: Step 2 에서 결정된 `"BE-only"` 또는 `"FE+BE"`

#### 8-2. 호출 순서

각 액션은 `npx tsx scripts/pipeline/cli.ts <action>` 으로 호출하고 아래 JSON 을 stdin 으로 전달한다.

공통 envelope (모든 emit-stage 호출에 포함):
```jsonc
{
  "feature": "...", "fsm_source": "...", "fsm_source_hash": "...", "mode": "BE-only" | "FE+BE",
  "command": "/fdd:plan:spec",
  "stage": "...",  "data": { ... },
  "attempts": 1,   // saga 1회 통과면 생략
  "llm": { "model": "...", "temperature": 0, "system_prompt": "...", "cost_usd": 0 }
}
```

**(a) `emit-stage` — stage="1_analysis"** (`SpecAnalysisZ`)

`data` 내용:
```jsonc
{
  "requirements":  [ /* fdd.stories[i] → { id: "story-{i+1}", text: action } */ ],
  "ambiguities":   [ /* Step 3a 의 uncertain / draft_notes */
    /* { requirement_id, phrase, kind: "missing_quantification"|"underspecified_criteria"|"missing_case", question } */
  ],
  "resolved_assumptions": [ /* { ambiguity_id, assumption } */ ]
}
```
`llm.temperature = 0.3`, `system_prompt` = 이 .md 의 내용.

**(b) `emit-fsm-attempt`** — Step 6a 검증이 한 번 이상 실패해 재설계했을 때만. 매 시도마다 호출.

```jsonc
{ "feature": "...", "attempt": 1, "fsm": { ...FSMCandidateZ }, "reasons": ["..."] }
```

Saga 가 abort 되어 Step 7a 까지 못 가면 (a) 와 (c)/(d) 도 호출하지 않는다.

**(c) `emit-stage` — stage="2_fsm"** (`FSMCandidateZ`, normalized)

`data` 내용:
```jsonc
{
  "states": ["..."], "events": ["..."], "initial": "...", "finals": ["..."],
  "transitions": [
    { "from": "...", "event": "...", "to": "...", "guard": null,
      "satisfies_requirements": ["story-1"] }
  ]
}
```
- **stories/api/actors 는 절대 포함하지 않는다** — 5-Agent 비교 공정성이 깨진다
- `attempts`: saga 시도 횟수 (예: 재시도 1번 했으면 2)
- `llm.temperature = 0`

**(d) `emit-fsm-meta`** — FDD 전용 sidecar (`2_fsm_meta.json`, manifest 미터치)

```jsonc
{
  "feature": "...",
  "meta": {
    "stories": [ /* { id, actor, action } */ ],
    "api":     [ /* "POST /api/subjects" 형식 */ ],
    "actors":  [ /* fdd.actors */ ]
  }
}
```

#### 8-3. 완료 메시지

```
Pipeline evidence:
  pipeline/{feature}/manifest.json           (stages 누적)
  pipeline/{feature}/1_analysis.json
  pipeline/{feature}/2_fsm.json
  pipeline/{feature}/2_fsm_meta.json
  [saga 시] pipeline/{feature}/2_attempts/attempt{n}.json
```

---

## Output

### Mermaid Diagram

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> screening : SUBMIT [isEligible]
    idle --> screen_failed : SUBMIT [!isEligible]
    screening --> enrolling : SCREEN_PASS
    screening --> screen_failed : SCREEN_FAIL
    enrolling --> enrolled : API_SUCCESS
    enrolling --> failed : API_FAILURE
    enrolled --> [*]
    screen_failed --> [*]
```

### Story → Path Mapping

```
Stories:
  [1] Researcher가 적격성 검사를 통과한 피험자를 등록한다
      path: idle → screening → enrolling → enrolled
      ac:   HTTP 201 | subject.status='ENROLLED' | enrolledAt 설정됨

  [2] Researcher가 부적격 피험자를 등록 시도한다
      path: idle → screen_failed
      ac:   HTTP 422 | subject 미생성
```

### Next Steps

```
Next steps:

  (FSM 검토)
  /fdd:plan:viz specs/{d1}/{d2}/{feature}.machine.yaml
  — 방금 정의한 FSM을 브라우저에서 시각적으로 확인합니다.

  (FE+BE 모드: gen:api 이전에 실행)
  /fdd:plan:ui specs/{d1}/{d2}/{feature}.machine.yaml
  — 컴포넌트 구조 확정 (gen:scenario UI 테스트의 기반)

  (gen 파이프라인 — 순서 준수)
  1. /fdd:gen:api      specs/{d1}/{d2}/{feature}.machine.yaml  — OpenAPI 계약 정의
  2. /fdd:gen:scenario specs/{d1}/{d2}/{feature}.machine.yaml  — 완전한 테스트 하네스 생성 (assertion 포함, TODO 없음)
  3. /fdd:gen:be       specs/{d1}/{d2}/{feature}.machine.yaml  — BE 구현 + E2E 테스트 루프
     (FE+BE 모드) /fdd:gen:fe  specs/{d1}/{d2}/{feature}.machine.yaml  — FE 구현 + UI 테스트 루프
  4. /fdd:gen:test     specs/{d1}/{d2}/{feature}.machine.yaml  — service layer unit test 생성

  (placeholder가 남아있는 경우)
  /fdd:plan:spec
  — 다음 미완성 FSM을 이어서 정의합니다.
```

---

## Constraints

- `fdd.status: complete` FSM은 반드시 사용자 확인을 받은 후에만 수정한다
- 검증에 실패하면 저장하지 않는다
- 모든 story는 `path` + `ac` 필드가 있어야 저장할 수 있다 — 매핑 없는 story 금지
- `story.path`는 `fdd-enumerate-paths` 출력의 `state_sequence`와 exact match여야 한다 — 저장 전 반드시 검증
- `fdd.api`: method + path만 기록한다 — 타입 정의는 `/fdd:gen:api`의 역할이다
- 대화형 모드에서 사용자가 "스킵"을 입력하면 clarify 단계를 건너뛰고 바로 설계한다
- AC는 `gen:test`가 그대로 assertion으로 사용한다 — 모호하게 쓰지 않는다
- `pipeline/{feature}/2_fsm.json` 에 FDD 메타(stories/api/actors)를 포함시키지 않는다 — 5-Agent 비교 대상이 아닌 sidecar (`2_fsm_meta.json`) 로 분리한다
- Saga abort 로 7a 미도달 시 `1_analysis.json` 도 emit 하지 않는다 (불완전 stage 를 manifest 에 남기지 않음)
