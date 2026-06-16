# /fdd:gen:fe — Generate FE Implementation

## Input
`$ARGUMENTS` — FSM 파일 경로

Example:
```
/fdd:gen:fe specs/trial/subject/enroll.machine.yaml
```

---

## Steps

### Step 1: Prerequisites

다음 파일들을 읽는다:
- `{arg}` FSM 파일 (`fdd.status: complete` 여야 함)
- `{same-dir}/{feature}.openapi.yaml`
- `{same-dir}/{feature}.scenarios.yaml`
- `{same-dir}/{feature}.ui_spec.yaml`  ← FE+BE 필수 (`/fdd:plan:ui` 결과)
- `{same-dir}/{feature}.wireframe.yaml`  ← 선택 (`/fdd:plan:wireframe` 결과, 있으면 레이아웃 결정에 사용)
- `specs/_shared/frames/{frame_ref}.frame.yaml`  ← wireframe 존재 시 frame_ref로 참조
- `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/fe/patterns.md`
- `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/fe/testing.md`
  ← UI 테스트 루프(Step 5)에서 `data-testid="state-{stateName}"` 패턴, interaction 매핑, MSW v2 패턴 참조
- `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/fe/wireframe.md`
  ← wireframe 존재 시 grebob 컴포넌트 카탈로그 참조

누락된 파일이 있으면 중단하고 안내한다:
- FSM 없음 또는 placeholder → `/fdd:plan:spec` 먼저 실행
- OpenAPI 없음 → `/fdd:gen:api` 먼저 실행
- scenarios 없음 → `/fdd:gen:scenario` 먼저 실행
- **ui_spec.yaml 없음 → `/fdd:plan:ui` 먼저 실행** (컴포넌트 구조 없이 생성하면 UI 테스트와 불일치 발생)
- wireframe.yaml 없음 → WARNING 출력 후 계속 진행 (L3 guidelines 기반 레이아웃)
- fe.md 없음 → 경고 출력 후 기본 React 패턴으로 계속 진행

**Stale 감지**: `{Feature}.ui.test.tsx` 헤더의 `@fdd-source-hash`와 현재 FSM 파일의 SHA-256 해시(앞 12자리)를 비교한다. 불일치 시 경고 출력:
> "⚠ FSM이 테스트 하네스 생성 이후 변경되었습니다. `/fdd:gen:scenario`를 먼저 재실행하세요."
중단하고 사용자에게 확인을 받는다.

**FSM 모드 확인:**
`fdd.actors`를 검토한다:
- 모든 actor가 `System(...)` 형태이면 → BE-only FSM. 경고 출력 후 중단:
  > "이 FSM은 시스템 간 통신 관점으로 작성된 BE-only FSM입니다. FE 생성에 적합하지 않습니다.
  > FE/BE 모드 FSM은 사용자 역할(Admin, User 등)을 actor로 사용하며, state가 사용자 관찰 가능한 상태로 설계됩니다.
  > `/fdd:plan:spec`에서 FSM을 FE/BE 모드로 재설계하거나, BE 구현만 필요하면 `/fdd:gen:be`를 사용하세요."
- 사용자 역할 actor가 있으면 → FE/BE FSM. 계속 진행.

CLAUDE.md의 `FDD_FE_PROJECT_PATH`를 읽는다.
- 값이 있으면 그대로 사용한다.
- 비어있으면 저장소 내 `package.json` 탐색으로 자동 감지(`@tanstack/react-query` 기준) 후 CLAUDE.md에 저장한다.
- 탐색에도 없으면 중단한다:
  > "FE 프로젝트를 찾을 수 없습니다. BE-only 프로젝트이면 `/fdd:gen:be`를 사용하거나, FE 경로를 CLAUDE.md의 `FDD_FE_PROJECT_PATH`에 직접 지정해주세요."

### Step 2: Explore Existing FE Structure

`{FDD_FE_PROJECT_PATH}/src/` 디렉토리를 탐색하여 기존 파일 구조를 파악한다.
기존 파일이 없으면 `fe.md`의 패턴을 따른다.

기존 생성 파일 존재 여부 확인 (`// @fdd-generated` 헤더 여부로 판단):
- **없음** → 초기 생성 모드
- **있음** → 재실행(diff) 모드

---

### [First Run]

#### Step 3a: Plan File List

생성할 파일을 결정한다 (`ui_spec.yaml` 컴포넌트 구조 + fe.md 패턴 + 기존 구조 기반).
`ui_spec.yaml`의 `components`, `routes`, `elements`를 기준으로 파일을 결정한다.

**wireframe.yaml이 존재하는 경우** (L2 결정론적 레이아웃):
- wireframe의 layout 트리를 JSX 구조로 직접 변환한다
- `component` 값으로 grebob import를 결정한다 (GrStack, GrButton 등)
- `state_visuals`로 FSM state별 조건부 렌더링을 결정한다 (추측 불필요)
- `frame_ref`로 올바른 Layout route에 배치한다

**wireframe.yaml이 없는 경우** (L3 가이드라인 기반):
- `fe/patterns.md`의 패턴을 따라 레이아웃을 결정한다 (기존 동작 유지)
각 디렉토리가 없으면 생성한다.

```
{FDD_FE_PROJECT_PATH}/src/
  features/{feature}/
    components/
      {Feature}Page.tsx            — FSM 상태 라우팅만 (조건부 렌더링, 비즈니스 로직 없음)
      {Feature}Form.tsx            — 폼 입력/유효성만 (submit Event emit)
      {Feature}DetailView.tsx      — 순수 데이터 표시만 (부수효과 없음)
    types/
      {feature}.types.ts           — FSM State union + OpenAPI Request/Response 타입만
  hooks/
    query/{domain}/{feature}/
      common.ts                    — QueryKey enum만
      get{Feature}.query.ts        — 단일 API 조회 (1 파일 = 1 API endpoint)
    mutation/{domain}/{feature}/
      common.ts                    — MutationKey enum만
      create{Feature}.mutation.ts  — 단일 API 변경 (1 파일 = 1 API endpoint)
  pages/
    {Feature}Page.tsx              — 라우터 진입점 (features/{feature} 렌더링만)
```

#### Step 4a: Generate Files

**공통 헤더** (모든 생성 파일에 포함):
```typescript
// @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
// generated-at: {timestamp}
// FSM 변경 시 /fdd:plan:spec → /fdd:gen:fe 순서로 재실행하세요.
```

**Page 컴포넌트** (`{Feature}Page.tsx`) 생성 원칙:
- `ui_spec.yaml`의 컴포넌트 구조와 1:1 대응
- FSM 상태를 기반으로 **조건부 렌더링만** (비즈니스 로직 없음)
- 상태명은 FSM YAML의 상태명과 1:1 대응
- `data-testid` 속성은 `ui_spec.yaml`의 `testId` 값 그대로 사용 (gen:scenario UI 테스트와 일치)
- `useSnackbarContext`, `useLangContext`로 알림/i18n 처리
- 뮤테이션은 `use{Feature}Mutation.ts` hooks에서 가져옴

**Query Hook** (`get{Feature}.query.ts`) 생성 원칙:
- `useBaseQuery` 래퍼, 1 파일 = 1 엔드포인트
- `fnOption.url`은 `@maven-rest` URL 타입 사용 (없으면 TODO)
- `staleTime`, `enabled` 조건 포함

**Mutation Hook** (`create{Feature}.mutation.ts`) 생성 원칙:
- `useBaseMutation` 래퍼, 1 파일 = 1 엔드포인트
- `errorCodeHandlers`: FSM 에러 전이에 대응하는 서버 에러 코드 처리
- 기본 에러 처리는 `useBaseMutation`이 snackbar로 자동 처리

**타입** (`{feature}.types.ts`) 생성 원칙:
- FSM 상태 union: `export type {Feature}State = 'idle' | ...`
- OpenAPI 기반 Request/Response interface
- TODO 필드는 `unknown` + TODO 주석으로 placeholder

---

### [Re-run] (after FSM/API change)

#### Step 3b: Compute Diff

새로 생성할 내용과 기존 파일의 diff를 계산한다:

```
변경 사항:

  features/{feature}/components/{FeatureName}Page.tsx
    + suspended 상태 렌더링 추가 (새 FSM 상태)
    ~ processing 상태 렌더링 변경

  features/{feature}/hooks/use{FeatureName}.ts
    + suspend() 함수 추가 (새 FSM Event)

  features/{feature}/types/{feature}.types.ts
    + 'suspended' 추가 to {FeatureName}State union

변경 없음:
  features/{feature}/components/{FeatureName}Form.tsx
  features/{feature}/api/{feature}.api.ts (엔드포인트 변경 없음)
```

개발자 수정 코드와 충돌 발생 시 명시적으로 알린다.

#### Step 4b: Confirm then Apply Delta

```
위 변경사항을 적용하시겠습니까? (y/n)
```

변경 없는 부분은 건드리지 않는다.

---

### Step 5: Run UI Tests & Fix Loop

코드 생성 완료 후 UI 테스트 하네스를 실행한다:

```bash
npx vitest run {Feature}.ui.test --reporter=verbose
```

**통과 시**: 완료.

**실패 시**: 오류 원인 분석 후 FE 코드를 수정하고 재실행한다. **최대 10회** 반복.

수정 원칙:
- `{Feature}.ui.test.tsx` (UI 하네스)는 절대 수정하지 않는다 — 하네스가 spec
- FE 코드(`{Feature}Page.tsx`, 컴포넌트, hooks 등)만 수정
- `data-testid`가 `ui_spec.yaml`의 `testId`와 불일치하면 FE 코드를 맞춘다
- 하네스 자체에 구조적 문제가 있는 경우 → 중단 후 원인 보고
  (`/fdd:plan:ui` → `/fdd:gen:scenario` 순서로 하네스 재생성 필요)
- **10회 반복 후에도 실패하면 강제 중단**하고 다음을 보고한다:
  - 남은 실패 테스트 목록
  - 마지막 시도에서 수정한 파일과 변경 내용
  - 구조적 원인 분석 (하네스 문제 vs 컴포넌트 로직 문제)

### Step 6: Visual Verification (wireframe 존재 시)

wireframe.yaml이 존재하는 경우, Playwright로 렌더링 결과를 검증한다.

**검증 항목:**
1. **element 존재**: wireframe에 정의된 모든 `ui_spec_ref` element가 DOM에 `data-testid`로 존재하는가
2. **FSM state별 렌더링**: 각 state_visuals에 정의된 state에서 올바른 element가 표시/숨김되는가
3. **JS 에러 없음**: 페이지 로드 및 state 전환 시 콘솔 에러가 없는가

```bash
# 개발 서버 실행 후
npx playwright test {Feature}.visual.test.ts
```

검증 실패 시 Step 5와 동일하게 FE 코드를 수정하고 재검증한다.
wireframe spec과 불일치하면 FE 코드를 wireframe에 맞춘다 (wireframe이 spec).

---

### Step 7: Emit Pipeline Evidence

> Step 5 의 UI 테스트 실행 결과를 `pipeline/{feature}/4b_fe_execution.json` 으로 떨어뜨린다.
> Step 6 visual 검증 결과는 evidence 에 포함하지 않는다 — pipeline schema 는 FSM 경로 기반 ExecutionReport 만 인식.
> 통과/실패 무관하게 호출 (10회 강제 중단 시에도).

#### 7-1. 메타데이터

- **feature**: `{arg}` 에서 `specs/` prefix 와 `.machine.yaml` suffix 제거
- **fsm_source_hash**: `pipeline/{feature}/manifest.json` 의 `fsm_source_hash` 그대로 사용
- **mode**: 반드시 `"FE+BE"` (이 커맨드는 FE+BE 전용)

#### 7-2. ExecutionReport 구성

`pipeline/{feature}/3_test_plan.json` 의 `paths[]` 와 vitest 결과를 결합한다.

```bash
npx vitest run {Feature}.ui.test --reporter=json --outputFile=/tmp/ui-results.json
```

`/tmp/ui-results.json` 에서 `testResults[*].assertionResults[*]` 를 path 와 매칭. 매칭 키는 `[{actor}] {action}` (gen:scenario 의 4b 출력 패턴).

각 path 에 대해:
```jsonc
{
  "path_id":               paths[i].id,
  "events":                paths[i].events,
  "expected_final_state":  paths[i].expected_final_state,
  "actual_final_state":    assertion.status === "passed" ? expected_final_state : "<failed>",
  "match":                 assertion.status === "passed",
  "trace":                 [],   // UI 테스트에서 FSM trace 직접 추적 불가
  "hypothesized_defect":   null  // FE 결함 카탈로그는 별도 정의되지 않음 — 항상 null
}
```

`defects_detected`: FE 는 BUG-N 카탈로그가 없으므로 빈 배열.
`pass_rate`: `results.filter(r => r.match).length / results.length`.

#### 7-3. 호출

```bash
echo '<payload-json>' | npx tsx scripts/pipeline/cli.ts emit-stage
```

payload:
```jsonc
{
  "feature":         "...",
  "fsm_source":      "{arg}",
  "fsm_source_hash": "<from manifest>",
  "mode":            "FE+BE",
  "stage":           "4b_fe_execution",
  "command":         "/fdd:gen:fe",
  "data":            { "results": [...], "defects_detected": [], "pass_rate": <0..1> }
  // llm 필드 없음 — algorithmic stage
}
```

#### 7-4. 완료 메시지

```
Pipeline evidence:
  pipeline/{feature}/4b_fe_execution.json    ({pass}/{total} passed)
  pipeline/{feature}/manifest.json           (stage 4b_fe_execution 추가)
```

---

## Completion

```
생성/업데이트:
  {FDD_FE_PROJECT_PATH}/src/features/{feature}/...

Pipeline evidence:
  pipeline/{feature}/4b_fe_execution.json
  pipeline/{feature}/manifest.json           (stage 4b_fe_execution 추가)

TODO (미완성 항목):
  - 타입 정의 (OpenAPI 스키마의 TODO 필드)
  - UI 디자인/스타일링
  - 라우터 등록

다음 단계:
  /fdd:gen:test specs/{d1}/{d2}/{feature}.machine.yaml  — service layer unit test 생성
```

---

## Constraints

- FSM 상태를 기반으로 컴포넌트 렌더링을 결정한다
- OpenAPI 타입 기반으로 API 호출을 작성한다
- `fe.md` 패턴을 반드시 따른다
- **grebob 인터페이스만 사용**: `guidelines/fe/grebob.md`의 원칙을 따른다
  - grebob이 export하는 컴포넌트/props/타입만 사용, 임의 생성 금지
  - MUI 직접 import 금지 — grebob 래핑 컴포넌트만 사용
  - wireframe spec의 간결 표기 → grebob 실제 props로 변환 (매핑 테이블 참조)
- 재실행 시 반드시 diff를 먼저 보여주고 confirm 받은 후 적용한다
- 변경 없는 파일/컴포넌트는 건드리지 않는다
- 개발자 수정 코드와 충돌 시 덮어쓰지 않고 경고한다
- `4b_fe_execution` emit 은 10회 강제 중단 시에도 호출한다 — 실패 흔적도 evidence 의 일부
- `4b_fe_execution` 은 algorithmic stage 이므로 `llm` 필드를 포함하지 않는다
- Step 6 visual 검증 결과는 emit 대상이 아니다 — pipeline schema 가 FSM 경로 ExecutionReport 만 다룬다
