# /fdd:gen:be — Generate BE Implementation

## Input
`$ARGUMENTS` — FSM 파일 경로

Example:
```
/fdd:gen:be specs/trial/subject/enroll.machine.yaml
```

---

## Steps

### Step 1: Prerequisites

다음 파일들을 읽는다:
- `{arg}` FSM 파일 (`fdd.status: complete` 여야 함)
- `{same-dir}/{feature}.openapi.yaml`
- `{same-dir}/{feature}.scenarios.yaml`
- `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/be/patterns.md`
- `{FDD_BE_PROJECT_PATH}/src/test/controller/{Feature}.controller.test.ts` ← E2E 하네스 (필수)

누락된 파일이 있으면 중단하고 안내한다:
- FSM 없음 또는 placeholder → `/fdd:plan:spec` 먼저 실행
- OpenAPI 없음 → `/fdd:gen:api` 먼저 실행
- scenarios 없음 → `/fdd:gen:scenario` 먼저 실행
- **controller.test.ts 없음 → `/fdd:gen:scenario` 먼저 실행** (하네스 없이 구현하면 TDD 원칙 위반)
- be.md 없음 → 경고 출력 후 be.md 기본 패턴(`@jnpmedi/cyan`)으로 계속 진행

**Stale 감지**: `controller.test.ts` 헤더의 `@fdd-source-hash`와 현재 FSM 파일의 SHA-256 해시(앞 12자리)를 비교한다. 불일치 시 경고 출력:
> "⚠ FSM이 테스트 하네스 생성 이후 변경되었습니다. `/fdd:gen:scenario`를 먼저 재실행하세요."
중단하고 사용자에게 확인을 받는다.

CLAUDE.md의 `FDD_BE_PROJECT_PATH`를 읽는다. 비어있으면 저장소 내 `package.json` 탐색으로 자동 감지(`@jnpmedi/cyan` 기준) 후 CLAUDE.md에 저장한다.

### Step 2: Explore Existing BE Structure

`{FDD_BE_PROJECT_PATH}/src/` 디렉토리를 탐색하여 기존 파일 구조를 파악한다.
기존 파일이 없으면 `be.md`의 패턴을 그대로 따른다.

기존 생성 파일 존재 여부 확인 (`// @fdd-generated` 헤더 여부로 판단):
- **없음** → 초기 생성 모드
- **있음** → 재실행(diff) 모드

---

### [First Run]

#### Step 3a: Plan File List

생성할 파일을 결정한다 (be.md 패턴 + 기존 구조 기반).
각 디렉토리가 없으면 생성한다 (`controller/`, `service/`, `entity/`, `model/`, `dto/`).

```
{FDD_BE_PROJECT_PATH}/src/
  controller/{Feature}.controller.ts           ← BaseController 상속
  service/{Feature}.entity.service.ts          ← DB CRUD + 감사 로그
  service/{Feature}.internal.service.ts        ← 비즈니스 로직
  entity/{Feature}.entity.ts                   ← @Entity 데코레이터
  model/{Feature}.model.ts                     ← ServiceBaseModel 상속
  dto/{Feature}.dto.ts                         ← plain interface + enum
  routes.ts                                    ← Controller 배열에 추가
```

#### Step 4a: Generate Files

**공통 헤더** (모든 생성 파일에 포함):
```typescript
// @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
// generated-at: {timestamp}
// FSM 변경 시 /fdd:plan:spec → /fdd:gen:be 순서로 재실행하세요.
```

**Controller** (`be.md` 패턴 준수):
- `extends BaseController`, 생성자에 `@Inject()`, 반환값은 DTO 직접 반환
- `@BodyParam`, `@PathParam`, `@HeaderParam`, `@SystemParam` 파라미터 데코레이터
- `internalService.validateCredential(authorization)` 인증 호출

**EntityService** (`{Feature}.entity.service.ts`):
- `@Scope(ScopeType.SINGLETON)`, DB CRUD (`model.insert/update/findOne`)
- 변경마다 `refAuditEntityService.create()` 호출
- `convertEntityToDto()` 메서드 포함

**InternalService** (`{Feature}.internal.service.ts`):
- `@Scope(ScopeType.SINGLETON)`, 비즈니스 로직 (TODO 주석)
- FSM 전이 전 Entity 상태 검증
- 에러: `throw MvnResponder(HttpResponder, MSA_CODE.MSA_RESOURCE_NOT_FOUND, {...})`

**Entity** (`{Feature}.entity.ts`):
- `@Entity({ name: "table_name" })`, `@PrimaryColumn({ default: () => uniqId() })`, `@Column`

**Model** (`{Feature}.model.ts`):
- `extends ServiceBaseModel<Entity>`, `@Scope(ScopeType.SINGLETON)`

**DTO** (`{Feature}.dto.ts`):
- plain TypeScript interface + enum만 (class-validator 없음)
- OpenAPI 스키마 기반, TODO 필드는 `unknown` 타입

---

### [Re-run] (after FSM/API change)

#### Step 3b: Compute Diff

새로 생성할 내용과 기존 파일의 diff를 계산한다:

```
변경 사항:

  controller/{Feature}.controller.ts
    + handleSuspend() 메서드 추가 (새 FSM 상태 대응)
    ~ handleCreate() 응답 형태 변경

  service/{Feature}.internal.service.ts
    + suspend() 메서드 추가
    ~ submit() 상태 검증 조건 변경

  dto/{Feature}.dto.ts
    + SubjectStatus enum에 'WITHDRAWN' 추가

변경 없음:
  controller/{Feature}.controller.ts: handleUpdate(), handleDelete()
  service/{Feature}.internal.service.ts: update(), delete()
```

개발자가 직접 수정한 부분(TODO 주석이 제거된 부분)과 충돌이 발생하면 명시적으로 알린다:

```
[주의] services/{feature}.service.ts의 submit() 메서드에 개발자 수정 코드가 있습니다.
  해당 메서드의 상태 검증 조건이 변경되었습니다. 직접 확인 후 병합해 주세요.
```

#### Step 4b: Confirm then Apply Delta

```
위 변경사항을 적용하시겠습니까? (y/n)
```

변경 없는 부분은 건드리지 않는다.

---

### Step 5: Run E2E Tests & Fix Loop

코드 생성 완료 후 E2E 하네스를 실행한다:

```bash
npx jest --testPathPattern={Feature}.controller.test --verbose
```

**통과 시**: 완료.

**실패 시**: 오류 원인 분석 후 BE 코드를 수정하고 재실행한다. **최대 10회** 반복.

수정 원칙:
- `controller.test.ts` (E2E 하네스)는 절대 수정하지 않는다 — 하네스가 spec
- BE 코드(`controller.ts`, `internal.service.ts`, `entity.service.ts` 등)만 수정
- 하네스 자체에 구조적 문제가 있는 경우(e.g. 잘못된 endpoint) → 중단 후 원인 보고
  (`/fdd:plan:spec` → `/fdd:gen:scenario` 순서로 하네스 재생성 필요)
- **10회 반복 후에도 실패하면 강제 중단**하고 다음을 보고한다:
  - 남은 실패 테스트 목록
  - 마지막 시도에서 수정한 파일과 변경 내용
  - 구조적 원인 분석 (하네스 문제 vs 구현 로직 문제)

---

### Step 6: Emit Pipeline Evidence

> 마지막 테스트 실행 결과를 `pipeline/{feature}/4a_be_execution.json` 으로 떨어뜨린다.
> 통과/실패와 무관하게 호출한다 — 10회 강제 중단 시에도 마지막 실행 결과를 emit (실패 흔적이 evidence 의 일부).

#### 6-1. 메타데이터

- **feature**: `{arg}` 에서 `specs/` prefix 와 `.machine.yaml` suffix 제거
- **fsm_source_hash**: `pipeline/{feature}/manifest.json` 의 `fsm_source_hash` 를 그대로 사용 (이미 plan:spec 에서 emit 됨)
- **mode**: `pipeline/{feature}/manifest.json` 의 `mode` 를 그대로 사용

#### 6-2. ExecutionReport 구성

`pipeline/{feature}/3_test_plan.json` 의 `paths[]` 와 마지막 테스트 실행 결과를 결합한다.

```bash
npx jest --testPathPattern={Feature}.controller.test --json > /tmp/test-results.json
```

`/tmp/test-results.json` 에서 `testResults[*].assertionResults[*]` 을 읽어 path 와 매칭한다:
- 매칭 키: `it()` 이름 = `3_test_plan.json` `paths[i].rationale` 의 `[{actor}] {action}` 부분
- 매칭 실패 시 paths 순서와 assertionResults 순서로 fallback

각 path 에 대해:
```jsonc
{
  "path_id":                paths[i].id,
  "events":                 paths[i].events,
  "expected_final_state":   paths[i].expected_final_state,
  "actual_final_state":     assertion.status === "passed" ? expected_final_state : "<failed>",
  "match":                  assertion.status === "passed",
  "trace":                  [],   // FSM trace 는 BE 테스트에서 추적 불가 — 빈 배열로 둔다
  "hypothesized_defect":    // 도메인 특화 결함 카탈로그 (evaluation/defect_catalog.ts) 가 있고
                            // assertion.failureMessages 에 BUG-N 패턴이 명시적으로 나오면 그 id,
                            // 아니면 null
}
```

`defects_detected`: 모든 `hypothesized_defect` 의 unique set.

`pass_rate`: `results.filter(r => r.match).length / results.length`.

#### 6-3. 호출

```bash
echo '<payload-json>' | npx tsx scripts/pipeline/cli.ts emit-stage
```

payload:
```jsonc
{
  "feature":         "...",
  "fsm_source":      "{arg}",
  "fsm_source_hash": "<from manifest>",
  "mode":            "<from manifest>",
  "stage":           "4a_be_execution",
  "command":         "/fdd:gen:be",
  "data":            { "results": [...], "defects_detected": [...], "pass_rate": <0..1> }
  // llm 필드 없음 — algorithmic stage (BE 코드 생성에 LLM 이 쓰였더라도 4a 는 "테스트 실행 결과 수집" 이라 LLM 추론 없음)
}
```

#### 6-4. 완료 메시지

```
Pipeline evidence:
  pipeline/{feature}/4a_be_execution.json    ({pass}/{total} passed, defects: {n})
  pipeline/{feature}/manifest.json           (stage 4a_be_execution 추가)
```

---

## Completion

```
생성/업데이트:
  {FDD_BE_PROJECT_PATH}/src/controller/{Feature}.controller.ts
  {FDD_BE_PROJECT_PATH}/src/service/{Feature}.entity.service.ts
  {FDD_BE_PROJECT_PATH}/src/service/{Feature}.internal.service.ts
  {FDD_BE_PROJECT_PATH}/src/entity/{Feature}.entity.ts
  {FDD_BE_PROJECT_PATH}/src/model/{Feature}.model.ts
  {FDD_BE_PROJECT_PATH}/src/dto/{Feature}.dto.ts

E2E 테스트 결과:
  {n} passed / {n} failed

Pipeline evidence:
  pipeline/{feature}/4a_be_execution.json
  pipeline/{feature}/manifest.json           (stage 4a_be_execution 추가)

(실패가 있는 경우)
수정된 코드:
  {수정된 파일 목록 + 수정 내용 요약}

TODO (미완성 항목):
  - routes.ts에 새 Controller 추가
  - migration/ 에 새 테이블 마이그레이션 파일 추가

다음 단계:
  /fdd:gen:test specs/{d1}/{d2}/{feature}.machine.yaml  — service layer unit test 생성
  (FE+BE 모드인 경우)
  /fdd:gen:fe specs/{d1}/{d2}/{feature}.machine.yaml    — FE 구현 생성
```

---

## Constraints

- FSM에 없는 상태/전이는 추가하지 않는다
- `be.md` 패턴을 반드시 따른다
- 재실행 시 반드시 diff를 먼저 보여주고 confirm 받은 후 적용한다
- 변경 없는 파일/메서드는 건드리지 않는다
- 개발자 수정 코드와 충돌 시 덮어쓰지 않고 경고한다
- `4a_be_execution` emit 은 10회 강제 중단 케이스에서도 호출한다 — 실패 흔적도 evidence 의 일부
- `4a_be_execution` 은 algorithmic stage 이므로 `llm` 필드를 포함하지 않는다 (코드 생성은 LLM 이 했더라도 stage 4 는 "실행 결과 수집" 이 책임)
