# /fdd:plan:wireframe — Define Visual Layout Structure

> FSM + ui_spec 기반으로 **시각적 레이아웃**을 확정합니다.
> **FE+BE 전용 — `FDD_FE_PROJECT_PATH`가 없는 프로젝트에서는 실행하지 않습니다.**
>
> 출력은 두 종류입니다:
> - **Frame wireframe** (`specs/_shared/frames/{frame}.frame.yaml`) — 앱 셸 레이아웃 (다중 프레임 지원)
> - **Content wireframe** (`specs/{d}/{m}/{feature}.wireframe.yaml`) — 페이지별 콘텐츠 레이아웃
>
> `gen:fe`가 이 스펙을 읽어 JSX 레이아웃을 결정론적으로 생성합니다.

## Input

`$ARGUMENTS` — FSM 파일 경로 (선택). 생략 시 전체 FE+BE FSM 대상.

```
/fdd:plan:wireframe                                          # 전체 FE+BE FSM 대상
/fdd:plan:wireframe specs/order/cart/place_order.machine.yaml # 특정 FSM
```

---

## Steps

### Step 1: Prerequisites

`CLAUDE.md`의 `FDD_FE_PROJECT_PATH`를 확인한다:
- 없음 → 중단: "이 프로젝트는 BE-only 모드입니다. `/fdd:plan:wireframe`은 FE+BE 모드에서만 사용합니다."

다음 파일들을 읽는다:
- `specs/overview.md` — Actor, Domain 용어, 역할 정의
- `$ARGUMENTS` 범위 내 `{feature}.ui_spec.yaml` 파일
  - ui_spec.yaml이 없는 FSM → 건너뛰고 WARNING: "`plan:ui` 먼저 실행 필요"
- `guidelines/fe/wireframe.md` — grebob 컴포넌트 카탈로그 + 레이아웃 패턴
- 기존 `specs/_shared/frames/*.frame.yaml` (있으면)

**FSM 모드 확인**: 각 FSM의 `fdd.actors`를 검토한다:
- 모든 actor가 `System(...)` 형태 → BE-only FSM. 건너뛰고 WARNING 출력.
- 사용자 역할 actor 포함 → FE+BE FSM. 계속 진행.

### Step 2: Frame Layout (프레임 정의)

`specs/_shared/frames/` 디렉토리를 확인한다.

**프레임이 없는 경우 (최초 실행):**

프로젝트의 페이지 유형을 분석하여 필요한 프레임들을 제안한다:
- overview.md의 actor 역할, FSM stories의 페이지 컨텍스트에서 도출
- 일반적 패턴: auth (인증), main (콘텐츠), admin (관리자) 등

각 프레임에 대해 다음을 정의한다:

```yaml
# specs/_shared/frames/{frame_id}.frame.yaml
# @fdd-generated from /fdd:plan:wireframe

frame_id: {frame_id}
description: "{프레임 설명}"

dimensions:
  header_height: "3.5rem"
  sidebar_width_expanded: "12.5rem"    # sidebar 없으면 생략
  sidebar_width_collapsed: "3.75rem"   # sidebar 없으면 생략
  content_padding: "1.5rem"

regions:
  header:
    component: GrBox
    position: fixed-top
    height: "$header_height"
    background: palette.maven-blue-bright
    children:
      - zone: header_left
        component: GrStack
        direction: row
        flex: 1
      - zone: header_right
        component: GrStack
        direction: row
        gap: "0.5rem"
        children:
          - slot: language_selector
          - slot: profile_dropdown

  sidebar:                             # 없는 프레임은 이 region 자체를 생략
    component: GrBox
    position: fixed-left
    width: "$sidebar_width_expanded"
    collapsible: true
    collapsed_width: "$sidebar_width_collapsed"
    background: palette.white
    children:
      - zone: logo
        height: "$header_height"
      - zone: navigation
        component: GrStack
        direction: column
        scrollable: true
        children:
          - repeat: nav_groups
      - zone: sidebar_footer
        position: bottom

  content:
    component: GrBox
    margin_left: "$sidebar_width_expanded"   # sidebar 없으면 "0"
    margin_top: "$header_height"
    padding: "$content_padding"
    background: palette.bg020
    children:
      - slot: outlet

  footer:                              # 없는 프레임은 이 region 자체를 생략
    component: GrBox
    position: fixed-bottom
    height: "$footer_height"
    background: palette.white

navigation:                            # sidebar가 있는 프레임만
  groups:
    - group_id: {group_id}
      label: { en: "Group Label", ko: "그룹 라벨" }
      icon: {MuiIconName}
      visibility:
        roles: [Admin, User]           # overview.md actors 참조
      items:
        - label: { en: "Item", ko: "항목" }
          path: /path
          icon: {MuiIconName}
          visibility:                  # 생략 시 그룹 visibility 상속
            roles: [Admin]
```

프레임 구조를 사용자에게 제안하고 확인받는다.

**프레임이 이미 있는 경우:**

기존 프레임을 읽고 content wireframe 단계(Step 3)로 진행.
새 프레임이 필요하면 추가 프레임만 제안.

### Step 3: Propose Content Layout

각 ui_spec.yaml의 각 page 컴포넌트에 대해 레이아웃을 제안한다.

**제안 과정:**

1. ui_spec.yaml에서 컴포넌트, element, fsm_states 읽기
2. `guidelines/fe/wireframe.md`의 레이아웃 패턴 참조:
   - 목록 페이지 → page_header + filter + GrDataGrid
   - 상세 페이지 → breadcrumb + card sections + actions
   - 폼 페이지 → card + stacked fields + action row
   - 모달 → GrDialog + fields + flex-end actions
3. 각 ui_spec element를 grebob 컴포넌트에 매핑:
   - `type: button` → `GrButton` (variant/color 결정)
   - `type: input` → `GrTextField`
   - `type: select` → `GrSelect`
   - `type: checkbox` → `GrCheckbox`
   - `role: list` → `GrDataGrid` 또는 반복 리스트
4. `state_visuals` 정의: 각 FSM state에서의 시각 변화

**출력 형식으로 제안:**

```
제안 레이아웃 — OrderListPage (frame: main):

  layout:
    GrStack (column, gap 1.5rem)
    ├── zone: page_header
    │   GrStack (row, space-between)
    │   ├── GrTypography h5 "주문 목록"
    │   └── [order-create-btn] GrButton contained/primary "주문하기"
    └── zone: content_area
        └── [order-list] GrDataGrid (4 columns, pagination)

  state_visuals:
    idle      → 기본 렌더
    loading   → order-list를 GrProgressLogo로 대체
    loaded    → order-list 표시
    error     → content_area를 에러 메시지 + 재시도 버튼으로 대체

불확실한 항목:
  - 필터/정렬 UI 필요 여부 → 확인 필요
```

### Step 3.5: Validation Gates

**모든 게이트를 통과해야 Step 4 진행 가능.**

#### Gate 1: Element Coverage
ui_spec의 모든 `testId`/`field` element가 wireframe에 `ui_spec_ref`로 존재해야 한다.

```
Element Coverage:
  ✅ order-create-btn → GrButton (contained, primary)
  ✅ order-list       → GrDataGrid (4 columns)
  ✅ name             → GrTextField (required)
  ❌ filter-input     → ui_spec_ref 없음 → 추가 필요
  Coverage: 3/4
```

#### Gate 2: State Visual Coverage
ui_spec의 모든 `fsm_states`가 wireframe의 `state_visuals`에 존재해야 한다.

```
State Visual Coverage:
  ✅ idle, loading, loaded, error — 모두 정의됨
  Coverage: 4/4 (100%)
```

#### Gate 3: Component Name Validation
모든 `component` 값이 `guidelines/fe/wireframe.md`의 grebob 카탈로그에 존재해야 한다.

#### Gate 4: Props Validation
각 element의 props가 해당 컴포넌트 카탈로그의 허용 값에 일치해야 하며, required props가 존재해야 한다.

```
Props Validation:
  ✅ GrButton variant=contained  → [contained, outlined, text]
  ✅ GrButton color=primary      → [primary, secondary, error, ...]
  ❌ GrButton variant=filled     → ERROR: not in allowed values
  ❌ GrDataGrid columns 누락     → ERROR: required prop missing
```

#### Gate 5: Frame Ref Validation
content wireframe의 `frame_ref`가 `specs/_shared/frames/` 내 실존하는 `frame_id`와 일치해야 한다.

#### Gate 6: Layout Structure Validation
- 모든 `zone`은 `children` 필수
- `GrDialog`는 `container`로만 사용 가능 (zone/element의 component로 사용 금지)
- `direction`은 `row` 또는 `column`만 허용

누락/위반 발견 시 사용자에게 보고하고 수정. **모든 게이트 통과 전까지 Step 4 진행 금지.**

### Step 4: Confirm and Save

Frame wireframe → `specs/_shared/frames/{frame_id}.frame.yaml`
Content wireframe → `specs/{d1}/{d2}/{feature}.wireframe.yaml`

#### Content Wireframe 형식

```yaml
# @fdd-generated from /fdd:plan:wireframe
# generated-at: {timestamp}
# source: specs/{d1}/{d2}/{feature}.machine.yaml
# ui_spec: specs/{d1}/{d2}/{feature}.ui_spec.yaml

feature: {feature-id}
frame_ref: {frame_id}
design_system: "@jnpmedi/grebob"

pages:
  {ComponentName}:
    ui_spec_ref: {ComponentName}
    layout:
      component: GrStack
      direction: column
      gap: "1.5rem"
      children:
        - zone: {zone_name}
          component: GrStack
          direction: row
          justify: space-between
          align: center
          children:
            - element:
                component: GrTypography
                variant: h5
                text: "{페이지 제목}"
            - element:
                ui_spec_ref: {testId}
                component: GrButton
                variant: contained
                color: primary
                label: "{라벨}"

    state_visuals:
      {state_name}:
        changes: []
      {state_name}:
        changes:
          - target: {testId 또는 zone_name}
            effect: {skeleton | visible | replace | loading | close}
            component: {GrProgressLogo 등, effect=replace/skeleton 시}
            props: {추가 props, effect=loading 시}
            children: [{effect=replace 시 대체 컨텐츠}]

  {ModalComponentName}:
    ui_spec_ref: {ComponentName}
    container:
      component: GrDialog
      max_width: {xs|sm|md|lg|xl}
      title: "{모달 제목}"
    layout:
      component: GrStack
      direction: column
      gap: "1rem"
      children:
        - element:
            ui_spec_ref: {field}
            component: GrTextField
            label: "{필드 라벨}"
            required: true
        - zone: actions
          component: GrStack
          direction: row
          justify: flex-end
          gap: "0.5rem"
          children:
            - element:
                ui_spec_ref: {testId}
                component: GrButton
                variant: outlined
                label: "{취소}"
            - element:
                ui_spec_ref: {testId}
                component: GrButton
                variant: contained
                label: "{확인}"
```

#### state_visuals effect 종류

| effect | 설명 | 추가 필드 |
|--------|------|----------|
| `skeleton` | 대상을 스켈레톤/로딩으로 대체 | `component` (GrProgressLogo, GrSkeleton 등) |
| `visible` | 대상 표시 (기본 상태 복원) | — |
| `replace` | 대상을 완전히 다른 UI로 교체 | `component`, `children` |
| `loading` | 대상에 로딩 상태 적용 | `props` (disabled 등) |
| `close` | 모달/드로어 닫기 | — |

### Step 5: Print Summary

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Wireframe Layout Structure
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Frames:
  auth  — header + footer (sidebar 없음)
  main  — GNB + LNB + content
  admin — GNB + admin LNB + content

저장된 파일:
  specs/_shared/frames/auth.frame.yaml
  specs/_shared/frames/main.frame.yaml
  specs/{d1}/{d2}/{feature}.wireframe.yaml

Pages: {n}개
  {ComponentName} — frame: {frame_id}, grebob: {주요 컴포넌트 목록}
  ...

Validation:
  Element Coverage:      {n}/{n} (100%)
  State Visual Coverage: {n}/{n} (100%)
  Component Names:       ✅ all valid
  Props Validation:      ✅ all valid
  Frame Refs:            ✅ all resolved

Next steps:
  npx fdd-wireframe                    — 브라우저에서 와이어프레임 프리뷰
  /fdd:plan:review                     — IA + FSM + UI + wireframe 전체 검토
  /fdd:gen:api                         — OpenAPI 계약 정의 (Gen Phase 시작)
```

### Step 6: Preview (선택 — 사용자가 프리뷰를 요청한 경우)

**환경 판별 후 실행:**
- `src/tools/fdd-wireframe/` 존재 → 플러그인 개발 모드 → `npm run dev:wireframe`
- 그 외 → 소비자 프로젝트 → `npx fdd-wireframe`

**자동 해결 (Self-Healing)** — 서버 시작이 실패하면 사용자에게 묻지 않고 직접 해결한다:

| 증상 | 해결 |
|------|------|
| `EADDRINUSE` | `lsof -ti:3702 \| xargs kill` 후 재실행 |
| `Cannot find module` | `npm install` 후 재실행 |
| `dist/` 미존재 | `npm run compile` 후 재실행 |

**시작 확인**: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3702` → `200`이어야 한다.
200이 아니면 위 표를 순서대로 시도한다. 3회 시도 후에도 실패 시에만 사용자에게 보고한다.

**Playwright 렌더링 검증** (Playwright 사용 가능 시):

```bash
npx playwright install chromium 2>/dev/null  # 최초 1회
```

```js
// 빠른 검증 스크립트 (인라인 실행)
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:3702');
  await page.waitForSelector('#app > *', { timeout: 5000 });
  const items = await page.$$('[data-wireframe]');
  console.log(`✅ Wireframe viewer OK — ${items.length} wireframes rendered`);
  await browser.close();
})();
```

렌더링 실패 시 콘솔 에러를 읽고 원인을 진단하여 수정한다.

---

## Constraints

- `FDD_FE_PROJECT_PATH`가 없는 프로젝트에서는 절대 실행하지 않는다
- `ui_spec.yaml`이 없는 FSM은 건너뛴다 — `plan:ui` 먼저 실행 필요
- 모든 `component` 값은 `guidelines/fe/wireframe.md`의 grebob 카탈로그에 있는 것만 사용
- 모든 props는 해당 컴포넌트 카탈로그의 허용 값만 사용
- 색상/배경은 시맨틱 토큰(`palette.*`)으로만 참조 — 하드코딩 금지
- 간격은 grebob 스케일(`"0.5rem"`, `"1rem"`, `"1.5rem"`, `"2rem"`) 사용
- content wireframe은 frame의 `outlet` 슬롯 내부만 정의 — frame region 재정의 금지
- 6개 validation gate 모두 통과 전까지 저장 금지
- `wireframe.yaml`은 `/fdd:plan:wireframe` 재실행으로만 변경한다
- 불확실한 레이아웃은 추측 없이 사용자에게 확인한다
