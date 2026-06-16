# /fdd:gen:scenario — Generate Complete Test Harness

> `@xstate/test`로 FSM의 모든 경로를 결정적으로 열거하고, **완전한** 테스트 하네스를 생성합니다.
> 경로 열거는 코드로 실행 — LLM 추론 없음. assertion은 FSM AC + OpenAPI schema에서 도출합니다.
> **assertion을 TODO로 남기지 않습니다** — gen:be/fe 전 테스트 코어가 완전히 확정되어야 합니다.
>
> - **BE-only**: 완전한 API E2E 테스트 (HTTP 요청 + assertion)
> - **FE+BE**: API E2E 테스트 + UI 인터랙션 테스트 (`ui_spec.yaml` 기반)

## Input
`$ARGUMENTS` — FSM 파일 경로

```
/fdd:gen:scenario specs/trial/subject/enroll.machine.yaml
```

---

## Core Principle

```
기존 방식 (동적):
  test harness 안에서 model.getPaths().forEach(path => it(...))
  → 런타임에 경로 열거 → 테스트 코드만 보면 무엇을 테스트하는지 불투명

신규 방식 (정적 + 결정적):
  [gen:scenario 실행 시] fdd-enumerate-paths 스크립트 → @xstate/test.getPaths() 실행
  → 경로 열거 + fdd.stories 코드 레벨 exact match → 매칭 결과(JSON) → 명시적 it() 블록 하드코딩
  → 테스트 파일 자체가 시나리오 명세서

경로 열거:  @xstate/test가 수학적으로 보장 (LLM 추론 없음)
story 매칭: 스크립트 코드가 exact match 처리 — LLM이 매칭 판단하지 않음
테스트 이름: 스크립트 출력의 story.actor + story.action
```

---

## Steps

### Step 1: Prerequisites

`CLAUDE.md`의 `FDD_FE_PROJECT_PATH`, `FDD_BE_PROJECT_PATH`를 읽어 프로젝트 모드를 결정한다.

**BE-only 모드** (`FDD_FE_PROJECT_PATH` 없음):

읽는 파일:
- `{arg}` FSM 파일
- `{same-dir}/{feature}.openapi.yaml`

누락 시 중단:
- FSM 없음 → `/fdd:plan:amend`
- FSM이 `fdd.status: placeholder` → `/fdd:plan:spec`
- OpenAPI 없음 → `/fdd:gen:api`
- OpenAPI에 TODO 스키마가 남아있으면 경고 출력 (계속은 가능)

출력 경로: `{FDD_BE_PROJECT_PATH}/src/test/controller/{Feature}.controller.test.ts`

**FE+BE 모드** (`FDD_FE_PROJECT_PATH` 있음):

읽는 파일 (추가):
- `{same-dir}/{feature}.ui_spec.yaml` ← 필수

누락 시 중단 (추가):
- `ui_spec.yaml` 없음 → `/fdd:plan:ui` 먼저 실행 후 다시 실행

출력 경로 (두 파일):
- `{FDD_BE_PROJECT_PATH}/src/test/controller/{Feature}.controller.test.ts` — API E2E 테스트
- `{FDD_FE_PROJECT_PATH}/src/test/ui/{Feature}.ui.test.tsx` — UI 인터랙션 테스트

기존 파일 존재 여부 확인:
- 없음 → 초기 생성 모드
- 있음 → 재실행(diff) 모드

---

### [First Run]

#### Step 2a: Run Path Enumeration Script

다음 Bash 명령어를 실행하여 @xstate/test가 열거한 경로 목록을 가져온다:

```bash
npx fdd-enumerate-paths {arg}
```

출력 예시:
```json
{
  "source_hash": "a1b2c3d4e5f6",
  "paths": [
    {
      "id": "path-001",
      "state_sequence": "idle → screening → enrolling → enrolled",
      "terminal_state": "enrolled",
      "transitions": [
        { "from": "idle",      "event": "SUBMIT" },
        { "from": "screening", "event": "SCREEN_PASS" },
        { "from": "enrolling", "event": "API_SUCCESS" }
      ],
      "story": {
        "actor": "Researcher",
        "action": "적격성 검사를 통과한 피험자를 등록한다",
        "precondition": "isEligible = true",
        "ac": ["HTTP 201", "subject.status == 'ENROLLED'", "subject.enrolledAt 설정됨"]
      },
      "path_type": "happy_path"
    },
    {
      "id": "path-002",
      "state_sequence": "idle → screen_failed",
      "terminal_state": "screen_failed",
      "transitions": [
        { "from": "idle", "event": "SUBMIT" }
      ],
      "story": {
        "actor": "Researcher",
        "action": "부적격 피험자를 등록 시도한다",
        "precondition": "isEligible = false",
        "ac": ["HTTP 422", "subject 생성되지 않음"]
      },
      "path_type": "guard_boundary"
    },
    {
      "id": "path-003",
      "state_sequence": "idle → unknown_state",
      "terminal_state": "unknown_state",
      "transitions": [
        { "from": "idle", "event": "SOME_EVENT" }
      ],
      "story": null,
      "path_type": "dead_path"
    }
  ]
}
```

스크립트 실행 실패 케이스:
- `story.path`가 열거된 경로에 없음 → exit(1), stderr에 유효 경로 목록 출력
  → `/fdd:plan:spec {fsm_file}` 으로 story.path 수정 필요

스크립트 실행 실패 시 중단하고 원인을 안내한다:
- `Cannot find module 'xstate'` → 프로젝트 루트에서 `npm install` 실행 후 재시도
- `Cannot find module '@xstate/test'` → 위 동일
- YAML 파싱 오류 → FSM 파일 문법 확인

#### Step 3a: Generate scenarios.yaml from Script Output

스크립트 출력을 그대로 사용한다. story 매칭은 스크립트가 코드 레벨에서 처리 완료.
LLM이 매칭 판단을 하지 않는다.

출력의 `source_hash`를 scenarios.yaml 헤더와 테스트 파일 헤더에 기록한다 (하위 gen 커맨드의 stale 감지용).

- `path_type: dead_path` (story: null) → WARNING 출력, 경로는 포함
- 스크립트가 exit(1)로 종료된 경우 → story.path 오류. `/fdd:plan:spec`으로 수정 후 재실행

저장 경로: `specs/{d1}/{d2}/{feature}.scenarios.yaml`

```yaml
# @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
# @fdd-source-hash: {source_hash}
# AUTO-GENERATED — update only by re-running /fdd:gen:scenario
# Reference only. Test SSOT is {Feature}.controller.test.ts

feature: {feature-id}
total_paths: {n}

paths:
  - id: path-001
    description: "idle → screening → enrolling → enrolled"
    type: happy_path
    story:
      actor: "Admin"
      action: "피험자 코드와 Study ID로 등록 요청을 보낸다"
    transitions:
      - { from: idle,      event: "SUBMIT [isEligible=true]" }
      - { from: screening, event: SCREEN_PASS }
      - { from: enrolling, event: API_SUCCESS }
    terminal_state: enrolled

  - id: path-003
    description: "idle → screen_failed"
    type: guard_boundary
    story:
      actor: "Admin"
      action: "적격 기준을 충족하지 않는 피험자로 등록을 시도한다"
    transitions:
      - { from: idle, event: "SUBMIT [isEligible=false]" }
    terminal_state: screen_failed

  - id: path-005
    description: "idle → unknown_state"
    type: dead_path         # WARNING: fdd.stories에 매칭되는 항목 없음
    story: null
    transitions:
      - { from: idle, event: SOME_EVENT }
    terminal_state: unknown_state
```

경로 유형 (`path_type`): 스크립트가 story.ac + story.precondition에서 코드로 분류
- `happy_path`: story 있음, AC에 4xx/5xx 없음, precondition에 `= false` 없음
- `error_path`: story 있음, AC에 HTTP 4xx/5xx 포함
- `guard_boundary`: story 있음, precondition에 `= false` 포함
- `dead_path`: story 없음 (WARNING — `/fdd:plan:spec`으로 story 추가 권장)

#### Step 4a: Generate Test Harness — BE-only 모드

`scenarios.yaml`의 각 경로를 **완전한 assertion이 포함된** `it()` 블록으로 생성한다.

**`it()` 이름 규칙:**
- story 매칭 성공: `[{actor}] {story.action}`
- dead path (story 없음): `path.description` (자동 생성 — plan:spec으로 story 추가 권장)

**assertion 도출 규칙:**
- HTTP status → FSM story AC의 `HTTP NNN` 항목에서 직접 추출
- request body → OpenAPI requestBody schema 기반 최소 유효 예제 (실제 값 사용, placeholder 금지)
- response assertion → OpenAPI response schema + FSM AC의 필드 조건
- 알려진 업계 표준(SCIM, OAuth 등) → 표준 값 그대로 사용

저장 경로: `{FDD_BE_PROJECT_PATH}/src/test/controller/{Feature}.controller.test.ts`

```typescript
// @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
// @fdd-source-hash: {source_hash}
// HARNESS FROZEN — 구조(it 목록) 변경은 /fdd:plan:spec → /fdd:gen:scenario 로만 가능

import { describe, it, expect, beforeEach } from '@jest/globals';
import { request } from '../common/utils/request';

describe('{FeatureName} (FSM-verified)', () => {
  let lastResponse: Awaited<ReturnType<typeof request>> | undefined;

  beforeEach(() => {
    lastResponse = undefined;
  });

  // ── path-001 · happy_path ─────────────────────────────────────────────────
  // idle → validating → forwarding → created
  it('[System(SCIM Client)] 유효한 SCIM User payload로 POST /Users 요청을 보낸다', async () => {
    // [SUBMIT]
    lastResponse = await request({
      method: 'POST',
      url: '/Users',
      headers: { Authorization: process.env.API_CREDENTIAL },
      body: {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName: 'test@example.com',
        name: { formatted: 'Test User' },
      },
    });
    // → created
    expect(lastResponse?.status).toBe(201);
    expect(lastResponse?.body.id).toBeDefined();
    expect(lastResponse?.body.meta).toBeDefined();
  });

  // ── path-002 · error_path ─────────────────────────────────────────────────
  // idle → validating → conflict
  it('[System(SCIM Client)] 이미 존재하는 userName으로 생성을 시도한다', async () => {
    // [SUBMIT]
    lastResponse = await request({
      method: 'POST',
      url: '/Users',
      headers: { Authorization: process.env.API_CREDENTIAL },
      body: {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
        userName: 'existing@example.com',
      },
    });
    // → conflict
    expect(lastResponse?.status).toBe(409);
    expect(lastResponse?.body.schemas).toContain(
      'urn:ietf:params:scim:api:messages:2.0:Error'
    );
  });

  // ── path-003 · guard_boundary ─────────────────────────────────────────────
  // idle → invalid
  it('[System(SCIM Client)] 필수 필드가 누락된 payload로 요청을 보낸다', async () => {
    // [SUBMIT isSchemaValid=false]
    lastResponse = await request({
      method: 'POST',
      url: '/Users',
      headers: { Authorization: process.env.API_CREDENTIAL },
      body: { schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'] }, // userName 누락
    });
    // → invalid
    expect(lastResponse?.status).toBe(400);
    expect(lastResponse?.body.schemas).toContain(
      'urn:ietf:params:scim:api:messages:2.0:Error'
    );
  });
});
```

dead_path가 있으면 WARNING 출력:
```
WARNING: story 없는 경로 발견
  path-005: "idle → unknown_state"
  → /fdd:plan:spec {fsm_file}  로 story 추가 권장 (또는 FSM에서 해당 전이 제거)
```

#### Step 4b: Generate Test Harness — FE+BE 모드 (추가)

BE-only 테스트 파일을 생성한 후, UI 인터랙션 테스트 파일을 추가로 생성한다.

저장 경로: `{FDD_FE_PROJECT_PATH}/src/test/ui/{Feature}.ui.test.tsx`

**반드시 먼저 읽는다:**
`node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/fe/testing.md`
← interaction 매핑 테이블, renderWithProviders 패턴, MSW v2 문법, state 렌더링 검증 패턴 참조

**FE 테스트 생성 알고리즘 (결정론적):**

각 path에 대해 `it()` 블록 생성:

**[1] import — Vitest + MSW v2 고정 (`testing.md` 참조):**
```typescript
import { describe, it, expect } from 'vitest';          // BE의 @jest/globals 아님
import { http, HttpResponse } from 'msw';                // MSW v2 (v1의 rest/res/ctx 아님)
```

**[2] MSW mock 핸들러 (`testing.md` MSW v2 패턴):**
- `happy_path` → 성공 응답 (story AC의 HTTP status, OpenAPI response schema 기반)
- `error_path` → 실패 응답 (story AC의 HTTP 4xx/5xx status)
- `dead_path` → mock 없음

**[3] 각 transition `{ from, event }` 처리:**
- 시스템 트리거 (API_SUCCESS 등) → interaction 없음, `findByTestId`로 결과 대기
- 사용자 트리거 → `ui_spec.yaml`에서 `triggers === event`인 element 찾기
  - element 없음 → **ERROR: 중단** + `/fdd:plan:ui 로 triggers: {event} 추가하세요.`
  - element 있음 → `testing.md` interaction 매핑 테이블 적용
  - SUBMIT 트리거: 해당 component의 input/select field 먼저 채운 후 submit 버튼 click

**[4] terminal state assertion (`testing.md` FSM State 렌더링 패턴):**
```typescript
expect(await screen.findByTestId('state-{terminal_state}')).toBeInTheDocument();
```

생성 예시:

```typescript
// @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml + ui_spec.yaml
// @fdd-source-hash: {source_hash}
// HARNESS FROZEN — 구조 변경은 /fdd:plan:spec → /fdd:plan:ui → /fdd:gen:scenario 로만 가능

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// ui_spec routes[0].component 기반
import { OrderListPage } from '@pages/OrderListPage';

const renderWithProviders = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
};

describe('{FeatureName} UI (FSM-verified)', () => {

  // ── path-001 · happy_path ─────────────────────────────────────────────────
  // idle → modal_open → submitting → done
  it('[User] 주문 정보를 입력하고 확인 버튼을 클릭한다', async () => {
    server.use(
      // MSW v2 — http + HttpResponse
      http.post('/orders', () =>
        HttpResponse.json({ id: '123', name: '테스트 주문' }, { status: 201 })
      )
    );
    renderWithProviders(<OrderListPage />);

    // [OPEN_MODAL] — ui_spec: testId=order-create-btn, triggers: OPEN_MODAL
    await userEvent.click(screen.getByTestId('order-create-btn'));

    // [SUBMIT] — ui_spec: label="주문명" (input), text="확인" (button, triggers: SUBMIT)
    await userEvent.type(screen.getByLabelText('주문명'), '테스트 주문');
    await userEvent.click(screen.getByText('확인'));

    // → done (terminal state assertion)
    expect(await screen.findByTestId('state-done')).toBeInTheDocument();
  });

  // ── path-002 · error_path ─────────────────────────────────────────────────
  // idle → modal_open → submitting → error
  it('[User] API 오류 발생 시 에러 상태가 표시된다', async () => {
    server.use(
      http.post('/orders', () =>
        HttpResponse.json({ message: 'Internal Server Error' }, { status: 500 })
      )
    );
    renderWithProviders(<OrderListPage />);

    await userEvent.click(screen.getByTestId('order-create-btn'));
    await userEvent.type(screen.getByLabelText('주문명'), '테스트 주문');
    await userEvent.click(screen.getByText('확인'));

    // → error (terminal state assertion)
    expect(await screen.findByTestId('state-error')).toBeInTheDocument();
  });
});
```

---

### [Re-run] Test file exists (after FSM change)

#### Step 2b: Re-run Enumeration Script

```bash
npx fdd-enumerate-paths {arg}
```

변경된 FSM의 경로를 다시 열거한다.

#### Step 3b: Re-enumerate Paths → Diff with Existing scenarios.yaml

| 변경 유형 | scenarios.yaml 처리 | 테스트 파일 처리 |
|-----------|--------------------|--------------------|
| 경로 추가 | 새 항목 추가 | 새 `it()` 블록 추가 (TODO 상태) |
| 경로 삭제 | 항목 유지 + `deprecated: true` | 해당 `it()` → `xit()` (감사 추적) |
| 경로 변경 | 내용 업데이트 | 해당 `it()` 내 주석 업데이트 + `// TODO: 재확인 필요` 추가 |
| story 변경 | story 업데이트 | `it()` 이름 업데이트 |
| 변경 없음 | 그대로 유지 | 기존 구현 완전 보존 |

diff 내용 출력:
```
경로 변경:
  + path-008: "[Admin] 피험자를 일시 정지한다" [신규 it() 추가]
  ~ path-003: guard 조건 변경 [재확인 필요]
  - path-005: deprecated [xit()로 변경]

변경 없음: path-001, path-002, path-004 (기존 구현 보존)
```

#### Step 4b: Confirm then Apply

```
위 변경사항을 적용하시겠습니까? (y/n)
```

---

### Step 5: Emit Pipeline Evidence

> First Run / Re-run 양쪽 모두 적용. 경로 열거가 곧 `TestPlan` 이므로 LLM 호출 없는 algorithmic stage 다.

#### 5-1. 메타데이터

- **feature**: `{arg}` 에서 `specs/` prefix 와 `.machine.yaml` suffix 제거
- **fsm_source_hash**: Step 2a/2b 의 enumerate-paths 출력 `source_hash` 를 그대로 사용
  - 안전 확인: `npx tsx scripts/pipeline/cli.ts sha12-file {arg}` 결과와 일치해야 함 — 불일치 시 enumerate-paths 와 emit.ts 의 hash 알고리즘 mismatch 로 보고
- **mode**: Step 1 에서 결정된 `"BE-only"` 또는 `"FE+BE"`
- **transitions_total**: `pipeline/{feature}/2_fsm.json` 의 `transitions.length` 를 읽어온다
  - 파일 없음 → 중단: `/fdd:plan:spec` 의 Step 8 (Emit Pipeline Evidence) 가 누락된 상태. plan:spec 재실행 필요

#### 5-2. TestPlan 구성

enumerate-paths 출력에서 결정론적으로 매핑한다 (LLM 추론 없음):

```jsonc
{
  "paths": [
    // 각 script.paths[i] 마다
    {
      "id":                    script.paths[i].id,                      // "path-001"
      "events":                script.paths[i].transitions.map(t => t.event),
      "expected_final_state":  script.paths[i].terminal_state,
      "rationale":             // story 있음: "{path_type}: [{story.actor}] {story.action}"
                               // story 없음: "{path_type}: {state_sequence}"
    }
  ],
  "coverage_summary": {
    "states_covered":        // 모든 path 의 state_sequence 를 split(" → ") 한 union
    "transitions_covered":   // 모든 path 의 transitions 를 "{from}→{to}" 형식으로 모은 union
                             //   (to 는 다음 transition 의 from 이거나 terminal_state)
    "transitions_total":     transitions_total,
    "coverage_ratio":        transitions_covered.length / transitions_total
  }
}
```

**dead_path 처리**: `story: null` 인 path 도 `paths[]` 에 포함시킨다 (rationale 에 `dead_path: {state_sequence}` 만 명시). TestPlanZ 자체는 story 개념이 없으므로 포함 제외하면 coverage 통계가 왜곡된다.

#### 5-3. 호출

```bash
echo '<payload-json>' | npx tsx scripts/pipeline/cli.ts emit-stage
```

payload 공통 envelope:
```jsonc
{
  "feature":         "...",
  "fsm_source":      "{arg}",
  "fsm_source_hash": "...",
  "mode":            "BE-only" | "FE+BE",
  "stage":           "3_test_plan",
  "command":         "/fdd:gen:scenario",
  "data":            { /* 위 TestPlan */ }
  // llm 필드 없음 — algorithmic stage
}
```

#### 5-4. 완료 메시지

```
Pipeline evidence:
  pipeline/{feature}/3_test_plan.json   ({n} paths, transition coverage {pct}%)
  pipeline/{feature}/manifest.json      (stage 3_test_plan 추가, model=null)
```

---

### Step 6: TODO 사후검증 (불변 제약 #2 자동 검증)

테스트 파일 저장 후 다음을 실행한다:

```bash
grep -n 'TODO' {출력된_테스트_파일_경로}
```

- **결과 없음** → 통과. Completion으로 진행.
- **결과 있음** → 불변 제약 위반. TODO가 포함된 라인을 출력하고, 해당 assertion을 FSM AC + OpenAPI schema에서 완전히 도출하여 즉시 수정한다. 수정 후 다시 검증한다. TODO가 남아있는 상태로 Completion에 도달하지 않는다.

---

## Completion

```
생성/업데이트:
  specs/{d1}/{d2}/{feature}.scenarios.yaml
  {FDD_BE_PROJECT_PATH}/src/test/controller/{Feature}.controller.test.ts
  (FE+BE 모드인 경우)
  {FDD_FE_PROJECT_PATH}/src/test/ui/{Feature}.ui.test.tsx
  pipeline/{feature}/3_test_plan.json
  pipeline/{feature}/manifest.json                (stage 3_test_plan 추가)

경로 수: {총 개수} (happy: {n}, error: {n}, guard: {n}, cycle: {n})
(dead_path가 있는 경우) WARNING: story 없는 경로 {n}개

다음 단계:
  /fdd:gen:be specs/{d1}/{d2}/{feature}.machine.yaml   — BE 구현 + E2E 테스트 실행
  (FE+BE 모드인 경우)
  /fdd:gen:fe specs/{d1}/{d2}/{feature}.machine.yaml   — FE 구현 생성
```

---

## Constraints

- 경로 열거 및 story 매칭은 `fdd-enumerate-paths` 스크립트가 수행 — LLM이 경로를 추측하거나 매칭 판단하지 않는다
- `it()` 이름은 스크립트 출력의 `story.actor + story.action`에서 가져온다 — story: null인 경로는 state_sequence 사용 (WARNING)
- 테스트 파일의 `it()` 구조는 스크립트 출력으로 결정됨 — 임의 추가/삭제 금지
- 삭제된 경로는 `xit()`로 변경하고 절대 삭제하지 않는다 (감사 추적)
- **assertion을 TODO로 남기지 않는다** — FSM AC + OpenAPI schema에서 완전히 도출한다
- HTTP status code는 FSM story AC에서 직접 추출 — 추측 금지
- request body는 OpenAPI requestBody schema 기반 실제 값 — placeholder 금지
- FE+BE 모드에서 `ui_spec.yaml` 없으면 중단 — `/fdd:plan:ui` 먼저 실행
- `scenarios.yaml`은 직접 편집 금지 — `/fdd:gen:scenario` 재실행으로만 변경
- FE 테스트: `testing.md`를 반드시 읽고 패턴을 따른다 — Vitest(`from 'vitest'`) + MSW v2(`http`, `HttpResponse`)
- FE 테스트: interaction은 `ui_spec.yaml` lookup으로 결정 — LLM이 testId/label 추측 금지
- FE 테스트: `ui_spec.yaml`에 `triggers` 없는 사용자 event 있으면 중단 — `/fdd:plan:ui`로 복귀
- FE 테스트: terminal state assertion은 `data-testid="state-{terminal_state}"` 패턴 고정
- `pipeline/{feature}/3_test_plan.json`은 enumerate-paths 출력에서 결정론적으로 매핑한다 — LLM 추론 금지
- `transitions_total`은 `pipeline/{feature}/2_fsm.json`을 SSOT로 한다 — FSM YAML을 다시 파싱하지 않는다 (2_fsm.json이 없으면 plan:spec 재실행)
- `3_test_plan` emit은 algorithmic stage이므로 `llm` 필드를 절대 포함하지 않는다 (포함 시 비교 시점 모델 통계 오염)
