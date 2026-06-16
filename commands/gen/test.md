# /fdd:gen:test — Generate Service Layer Unit Tests

> `gen:be` 생성 코드를 기반으로 service layer 단위 테스트를 생성합니다.
> E2E/UI 테스트는 `gen:scenario`에서 이미 완성 — `gen:test`는 service 비즈니스 로직 격리 테스트 담당.

## Input

`$ARGUMENTS` — FSM 파일 경로

```
/fdd:gen:test specs/trial/subject/enroll.machine.yaml
```

---

## Core Principle

```
역할 분리:
  gen:scenario → E2E/UI 테스트 (HTTP boundary + UI 검증, assertion 완성)
  gen:test     → service layer 단위 테스트 (비즈니스 로직 격리 검증)

gen:test가 하는 것:
  FSM stories → jest.spyOn으로 EntityService mock → InternalService 격리 테스트
  각 story의 business operation 하나당 it() 블록 하나
```

---

## Steps

### Step 1: Prerequisites

다음 파일들을 읽는다:
- `{arg}` FSM 파일
- `{same-dir}/{feature}.openapi.yaml`
- `{FDD_BE_PROJECT_PATH}/src/service/{Feature}.internal.service.ts`  ← gen:be 결과 (필수)
- `{FDD_BE_PROJECT_PATH}/src/service/{Feature}.entity.service.ts`    ← mock 대상
- `{FDD_BE_PROJECT_PATH}/src/dto/{Feature}.dto.ts`
- `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/be/testing.md`

`CLAUDE.md`의 `FDD_BE_PROJECT_PATH`를 읽는다.

누락된 파일이 있으면 중단:
- `openapi.yaml` 없음 → `/fdd:gen:api` 먼저 실행
- `internal.service.ts` 없음 → `/fdd:gen:be` 먼저 실행

출력 경로: `{FDD_BE_PROJECT_PATH}/src/test/service/{Feature}.service.test.ts`

기존 파일 확인:
- 없음 → 초기 생성 모드
- 있음 → 재실행 모드 (이미 구현된 it() 블록 보존)

---

### Step 2: Derive Unit Test Cases from FSM Stories

FSM `fdd.stories`에서 service operation별 테스트 케이스를 도출한다.

**도출 규칙:**
- `happy_path` story → 정상 동작 `it()` (entity 저장/조회/갱신 + DTO 반환 검증)
- `error_path` story → 실패 동작 `it()` (에러 throw, 부정 조건 검증)
- `guard_boundary` story → 조건 분기 `it()` (guard 조건에 따른 서비스 로직 분기)
- `cycle` story → 재시도 동작 `it()`

**operation 이름 추론:**
- `fdd.api[*].method + path`에서 HTTP verb → service method 이름 추론
  - POST → `create`, GET → `get`/`list`, PUT/PATCH → `update`, DELETE → `delete`
- `gen:be` 생성 `internal.service.ts`의 실제 메서드 이름 우선 사용

---

### Step 3: Generate Unit Test File

`gen:be` 생성 파일에서 import 경로, 클래스 이름, 메서드 시그니처를 파악하여 테스트 파일을 생성한다.

```typescript
// @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
// Unit tests for {Feature}InternalService
// FSM stories → service operation 격리 테스트

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Injector } from "@jnpmedi/cyan/dist/core";
import type { AnyActant } from "@maven-rest/common/flax.types";
import { {Feature}EntityService } from "@service/{Feature}.entity.service";
import { {Feature}InternalService } from "@service/{Feature}.internal.service";
import type { Create{Feature}Body } from "@dto/{Feature}.dto";

const actant: AnyActant = { ipAddr: "0.0.0.0", userAgent: "test" };

describe("{Feature}InternalService", () => {
  let service: {Feature}InternalService;
  let entityService: jest.Mocked<{Feature}EntityService>;

  beforeEach(() => {
    entityService = Injector.resolve({Feature}EntityService) as jest.Mocked<{Feature}EntityService>;
    service = new {Feature}InternalService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── create ────────────────────────────────────────────────────────────────
  // FSM: idle → validating → forwarding → created
  // AC: entity 저장, DTO 반환
  it("유효한 payload로 생성 시 entity가 저장되고 DTO를 반환한다", async () => {
    // given
    const body: Create{Feature}Body = { userName: "test@example.com", name: { formatted: "Test User" } };
    const mockEntity = { id: "1", userName: "test@example.com" };
    jest.spyOn(entityService, "findByUserName").mockResolvedValue(null);
    jest.spyOn(entityService, "insert").mockResolvedValue(mockEntity);

    // when
    const result = await service.create(body, actant);

    // then
    expect(entityService.insert).toHaveBeenCalledWith(
      expect.objectContaining({ userName: "test@example.com" })
    );
    expect(result.id).toBeDefined();
    expect(result.userName).toBe("test@example.com");
  });

  // FSM: idle → validating → conflict
  // AC: conflict 에러 (HTTP 409)
  it("중복 userName이면 conflict 에러를 던진다", async () => {
    // given
    const body: Create{Feature}Body = { userName: "existing@example.com" };
    jest.spyOn(entityService, "findByUserName").mockResolvedValue({ id: "0", userName: "existing@example.com" });

    // when / then
    await expect(service.create(body, actant)).rejects.toThrow();
    expect(entityService.insert).not.toHaveBeenCalled();
  });

  // FSM: idle → validating → forwarding → server_error
  // AC: 어댑터 오류 시 server_error
  it("어댑터 forward 실패 시 server_error를 던진다", async () => {
    // given
    jest.spyOn(entityService, "findByUserName").mockResolvedValue(null);
    jest.spyOn(entityService, "insert").mockRejectedValue(new Error("adapter error"));

    // when / then
    await expect(service.create({ userName: "test@example.com" }, actant)).rejects.toThrow();
  });
});
```

**작성 원칙:**
- `from "@jest/globals"` 필수 (global jest 아님)
- `jest.spyOn` 대상: `EntityService` — `InternalService` 로직만 격리
- mock 값: OpenAPI response schema 기반 최소 유효 객체
- bigint id는 `expect.any(String)` 으로 검증
- `Injector.resolve` 패턴 — `be/testing.md` 가이드라인 준수

---

### Step 4: Save + Run Tests

변경 사항을 보여주고 confirm 후 저장:

```
채울 테스트:
  '유효한 payload로 생성 시 entity가 저장되고 DTO를 반환한다'
  '중복 userName이면 conflict 에러를 던진다'
  '어댑터 forward 실패 시 server_error를 던진다'

진행하시겠습니까? (y/n)
```

저장 후 테스트 실행:

```bash
npx jest --testPathPattern={Feature}.service.test --verbose
```

**테스트 실패 시:**
- 실패 원인 분석
- `internal.service.ts` 로직 버그 → **service 코드 수정**
- assertion이 잘못된 경우 → **해당 assertion만 수정**
- 수정 후 테스트 재실행

---

### [Re-run] 재실행 모드

기존 파일이 있는 경우:
- 이미 구현된 `it()` 블록 (TODO 없음) → **절대 건드리지 않음**
- FSM stories에 새 story 추가된 경우 → 새 `it()` 블록 추가
- story 변경된 경우 → 해당 `it()` 주석 업데이트 + `// TODO: 재확인 필요` 추가

---

## Completion

```
생성/업데이트:
  {FDD_BE_PROJECT_PATH}/src/test/service/{Feature}.service.test.ts

테스트: {n}개 생성
결과: {n} passed / {n} failed

(실패가 있는 경우)
수정된 코드:
  {FDD_BE_PROJECT_PATH}/src/service/{Feature}.internal.service.ts — {수정 내용 요약}

다음 단계:
  모든 테스트 통과 확인 후 완료
```

---

## Constraints

- `service.test.ts`의 `describe/it` 구조는 FSM stories에서 도출한다
- 재실행 시 이미 구현된 `it()` 블록 (TODO 없음)은 절대 건드리지 않는다
- `gen:be` 생성 파일에서 실제 클래스명/메서드명을 파악하여 import — 추측 금지
- `jest.spyOn` 대상은 `EntityService` — `Injector.resolve` 패턴 준수
- `from "@jest/globals"` 필수
- E2E 하네스(`controller.test.ts`)는 이 커맨드에서 수정하지 않는다
- 신규 `it()` 블록 추가는 FSM stories 변경이 있는 경우에만
