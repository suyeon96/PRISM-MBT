# /fdd:plan:ui — Define UI Component Structure

> FSM 상태와 stories를 기반으로 컴포넌트 구조를 확정합니다.
> **FE+BE 전용 — `FDD_FE_PROJECT_PATH`가 없는 프로젝트에서는 실행하지 않습니다.**
>
> 출력(`ui_spec.yaml`)은 두 곳에서 사용됩니다:
> - `/fdd:gen:scenario` — UI 인터랙션 테스트 생성의 기반
> - `/fdd:gen:fe` — 컴포넌트 코드 생성의 기반

## Input

`$ARGUMENTS` — FSM 파일 경로 (선택). 생략 시 전체 FE+BE FSM 대상.

```
/fdd:plan:ui                                              # 전체 FE+BE FSM 대상
/fdd:plan:ui specs/order/cart/place_order.machine.yaml   # 특정 FSM
```

---

## Steps

### Step 1: Prerequisites

`CLAUDE.md`의 `FDD_FE_PROJECT_PATH`를 확인한다:
- 없음 → 중단: "이 프로젝트는 BE-only 모드입니다. `/fdd:plan:ui`는 FE+BE 모드에서만 사용합니다."

다음 파일들을 읽는다:
- `specs/overview.md` — Actor, Domain 용어
- `$ARGUMENTS` 범위 내 모든 `fdd.status: complete` FSM 파일
  - placeholder FSM은 건너뛰고 WARNING 출력

**FSM 모드 확인**: 각 FSM의 `fdd.actors`를 검토한다:
- 모든 actor가 `System(...)` 형태이면 → BE-only FSM. 해당 FSM을 건너뛰고 WARNING 출력:
  > "WARNING: {feature}.machine.yaml은 System-only actors로 작성된 BE-only FSM입니다. plan:ui 대상에서 제외합니다."
- 사용자 역할 actor가 있으면 → FE/BE FSM. 계속 진행.

### Step 2: Extract UI Hints from FSM Stories

각 FSM의 `fdd.stories`에서 UI 정보를 추출한다.

**element 힌트 추출 규칙 (story.action에서):**
- "~버튼을 클릭한다" / "~을 누른다" → button element, label 추출
- "~를 입력한다" / "~을 작성한다" → input element, label 추출
- "~를 선택한다" → select/radio element, label 추출
- "~페이지에서" / "~화면에서" → page/route 컨텍스트 추출

**UI 상태 힌트 추출 규칙 (story.expected에서):**
- "~가 표시된다" / "~가 보인다" → UI 텍스트/컴포넌트 출력
- "~로 이동한다" → route transition

**FSM 상태 분류:**
- 사용자가 직접 관찰하는 상태 → UI 컴포넌트/뷰로 매핑
- 내부 처리 상태 (loading, submitting 등) → 기존 컴포넌트의 상태 변화로 처리

### Step 3: Propose Component Structure

추출한 정보를 바탕으로 컴포넌트 구조를 제안한다.

**제안 기준:**
- FSM의 최상위 컨텍스트(story.action의 "~페이지에서") → Page component
- modal/drawer를 여는 FSM 전이 → Modal/Drawer component
- 여러 FSM에서 공유되는 UI → Shared component
- 단순 데이터 표시 → View component (props only)

**출력 형식으로 제안:**

```
제안 컴포넌트 구조:

  routes:
    /orders                 → OrderListPage
    /orders/new             → (없음 — modal로 처리)

  components:
    OrderListPage
      fsm_states: [idle, loading, loaded, error]
      주요 elements:
        [order-create-btn] "주문하기" 버튼 (OPEN_MODAL 트리거)
        [order-list] 주문 목록 표시 영역

    OrderCreateModal
      fsm_states: [modal_open, submitting, done, error]
      주요 elements:
        [name] "주문명" 입력 (field: name)
        [confirm-btn] "확인" 버튼 (SUBMIT 트리거)
        [cancel-btn] "취소" 버튼 (CANCEL 트리거)

불확실한 항목:
  - OrderListPage의 필터/정렬 UI 존재 여부 (stories에 언급 없음)
  → 확인 필요
```

불확실한 항목은 추측 없이 명시하고 사용자에게 확인한다.

### Step 3.5: FSM Event Coverage 검증

**사용자 트리거 event 식별:**
- actor가 사람 역할(`Admin`, `User`, `Researcher` 등)인 story에서 발생하는 event → 사용자 트리거
- API 응답 event (`API_SUCCESS`, `API_FAILURE` 등) → 시스템 트리거 (element 매핑 불필요)
- actor가 `System(...)` 형태인 story에서만 발생하는 event → 시스템 트리거

**검증:**
모든 사용자 트리거 event에 대해 `elements`에 `triggers: {EVENT_NAME}`인 요소가 반드시 존재해야 한다.

```
Event Coverage 검증:
  ✅ OPEN_MODAL  → order-create-btn (button, triggers: OPEN_MODAL)
  ✅ SUBMIT      → "확인" button (triggers: SUBMIT)
  ✅ CANCEL      → "취소" button (triggers: CANCEL)
  ❌ RESET       → triggers: RESET 인 element 없음 → 사용자에게 확인 필요
```

누락된 event → 사용자에게 확인 후 element 추가. **모든 사용자 트리거 event가 커버될 때까지 Step 4 진행 금지.**

### Step 4: Confirm and Save

제안 구조를 사용자가 확인하면 `specs/{d1}/{d2}/ui_spec.yaml`을 저장한다.

여러 FSM을 대상으로 한 경우 FSM별로 각각 저장한다.

저장 경로: `specs/{d1}/{d2}/{feature}.ui_spec.yaml`

```yaml
# @fdd-generated from /fdd:plan:ui
# generated-at: {timestamp}
# source: specs/{d1}/{d2}/{feature}.machine.yaml
#
# triggers 규칙:
# - type: button/input/select/checkbox → 사용자가 직접 조작하는 요소는 triggers 필수
# - triggers 값은 FSM에 정의된 event 이름과 정확히 일치 (SCREAMING_SNAKE_CASE)
# - 표시 전용 요소 (role: list/text/heading 등) → triggers 불필요
# - input 필드가 독립 event를 트리거하지 않는 경우 (SUBMIT 버튼이 처리) → triggers 생략 가능

feature: {feature-id}

routes:
  - path: /orders
    component: OrderListPage

components:
  OrderListPage:
    fsm_states: [idle, loading, loaded, error]
    elements:
      - testId: order-create-btn
        label: "주문하기"
        triggers: OPEN_MODAL
      - testId: order-list
        role: list

  OrderCreateModal:
    fsm_states: [modal_open, submitting, done]
    elements:
      - label: "주문명"
        type: input
        field: name        # gen:fe가 OpenAPI requestBody field와 연결
      - text: "확인"
        type: button
        triggers: SUBMIT
      - text: "취소"
        type: button
        triggers: CANCEL

notes:
  - "OrderListPage 필터 UI는 v1 범위 외"
```

**field 명명 주의:**
- `field` 값은 UI 관점 이름 (임시) — `gen:fe`가 OpenAPI requestBody 스키마와 연결 시 정확한 field명으로 교체
- API field 이름 매핑은 이 단계의 역할이 아님

### Step 5: Print Summary

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  UI Component Structure
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

저장된 파일:
  specs/{d1}/{d2}/{feature}.ui_spec.yaml

컴포넌트: {n}개
  {ComponentName}  — {fsm_states 목록}
  ...

routes: {n}개
  {path} → {component}

불확실 항목:
  {있는 경우 목록}

Next steps:
  /fdd:plan:review  — IA + FSM + UI 구조 전체 검토
  /fdd:gen:api      — OpenAPI 계약 정의 (Gen Phase 시작)
```

---

## Constraints

- `FDD_FE_PROJECT_PATH`가 없는 프로젝트에서는 절대 실행하지 않는다
- API field 이름 매핑은 하지 않는다 — `gen:fe`의 역할
- element 정보가 불명확하면 추측 없이 `notes`에 기록하고 사용자에게 확인한다
- `fdd.status: placeholder` FSM은 건너뛴다 — `plan:spec` 먼저 실행 필요
- `ui_spec.yaml`은 `/fdd:plan:ui` 재실행으로만 변경한다
- 모든 사용자 트리거 event에 `triggers` element가 존재해야 저장할 수 있다 — Step 3.5 검증 통과 전까지 저장 금지
- `triggers` 값은 FSM event 이름과 exact match — LLM이 추측하지 않는다
