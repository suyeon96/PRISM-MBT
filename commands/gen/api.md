# /fdd:gen:api — Generate OpenAPI Spec

## Input
`$ARGUMENTS` — FSM 파일 경로

Example:
```
/fdd:gen:api specs/trial/subject/enroll.machine.yaml
```

---

## Steps

### Step 1: Prerequisites

FSM 파일을 읽는다.

- 파일 없음 → 중단: `/fdd:plan:amend` 먼저 실행
- `fdd.status: placeholder` → 중단: `/fdd:plan:spec` 먼저 실행
- `fdd.status: complete` → 계속

### Step 2: Load Shared Components

`specs/components.openapi.yaml` 존재 여부를 확인한다:

- **있음** → 로드하여 기존 공통 스키마 목록을 파악한다. 이후 feature openapi에서 `$ref`로 참조한다.
- **없음** → Step 3에서 feature openapi 생성 후, 재사용 가능한 스키마를 추출하여 `specs/components.openapi.yaml`을 함께 생성한다.

### Step 3: Determine Error Response Schema

`specs/components.openapi.yaml`에 정의된 에러 스키마를 확인하고, 이 엔드포인트에 맞는 것을 선택한다:

- **외부 공개 API (표준 프로토콜)**: 해당 표준의 에러 포맷을 사용한다
  - 예: SCIM RFC 7644 → `ScimError`, OAuth → RFC 6749 error 포맷
- **내부/관리 엔드포인트**: 프로젝트 공통 에러 포맷을 사용한다
  - 예: 프로젝트에 `AppError` 또는 유사 스키마가 정의되어 있으면 참조
- **에러 스키마 미정의**: Step 4a/6a에서 feature openapi를 생성하면서 함께 정의한다

**성공 응답 공통 규칙**: 성공 시 `{ result: true, data: ... }` 같은 wrapper를 쓰지 않는다 — 엔티티 또는 결과 객체를 직접 반환한다.

**목록(List) 엔드포인트 응답**:
- 내부 API의 목록 응답은 `PaginatedResponse`를 사용한다:
  ```yaml
  schema:
    allOf:
      - $ref: "../../components.openapi.yaml#/components/schemas/PaginatedResponse"
      - type: object
        properties:
          items:
            type: array
            items:
              $ref: "../../components.openapi.yaml#/components/schemas/ResourceDto"
  ```
- 외부 표준 프로토콜(예: SCIM)의 목록은 해당 표준 포맷을 따른다
- `count`는 `string` 타입 — bigint 직렬화 때문에 integer로 정의하지 않는다

**실패 응답 공통 규칙**: 에러 코드/메시지는 프로젝트에서 사전 정의된 레지스트리를 사용한다 — 임의의 문자열을 쓰지 않는다.

---

### Step 4: Check Existing Feature File

`{same-dir}/{feature}.openapi.yaml` 존재 여부를 확인한다:

- **없음** → First Run 모드
- **있음** → Re-run (diff) 모드

---

### [First Run] openapi.yaml 없음

#### Step 5a: Analyze FSM

다음 소스에서 스키마를 최대한 도출한다:

1. **FSM 전이 → status code**: story AC의 `HTTP NNN` 항목에서 직접 추출
   - `HTTP 204`: 응답 body 없음 — `responses."204": { description: "..." }` 만 정의하고 `content` 블록을 추가하지 않는다
2. **story AC → 응답 필드 힌트**: AC에 언급된 필드명 (e.g. `user.active`, `apiKey`, `expiresAt`)
3. **도메인 지식 활용**: 알려진 업계 표준(RFC, OAuth 등)은 스키마를 완전하게 생성한다. LLM이 알고 있는 스키마는 TODO로 비워두지 않는다.
4. **`$ref` 우선**: `specs/components.openapi.yaml`에 동일한 스키마가 있으면 새로 정의하지 않고 참조한다.

스키마를 알 수 없는 경우에만 `TODO` 주석으로 표시한다. "개발자가 채운다"는 최후의 수단이다.

#### Step 6a: Generate Feature OpenAPI YAML

저장 경로: `specs/{d1}/{d2}/{feature}.openapi.yaml`

> **`$ref` 상대경로 기준**: 예시의 `"../../components.openapi.yaml"`은 `specs/{d1}/{d2}/` 2단계 디렉토리 구조를 가정한다. feature 파일 위치에 따라 상대경로 깊이를 맞춘다.

```yaml
# @fdd-generated from specs/{d1}/{d2}/{feature}.machine.yaml
# generated-at: {timestamp}
openapi: "3.0.3"
info:
  title: "{Feature} API"
  version: "1.0.0"
paths:
  /resource/{id}:
    put:
      summary: "{fdd.description}"
      operationId: updateResource
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "../../components.openapi.yaml#/components/schemas/ResourceBody"
      responses:
        "200":
          description: "Success — forwarding → updated"
          content:
            application/json:
              schema:
                $ref: "../../components.openapi.yaml#/components/schemas/Resource"
        "404":
          description: "Not found — forwarding → not_found"
          content:
            application/json:
              schema:
                $ref: "../../components.openapi.yaml#/components/schemas/ErrorResponse"
```

공통 스키마는 로컬 `components`에 재정의하지 않고 `specs/components.openapi.yaml`을 `$ref`로 참조한다.

#### Step 7a: Update specs/components.openapi.yaml

feature openapi를 생성한 후, 재사용 가능한 스키마를 `specs/components.openapi.yaml`에 추가/병합한다.

- 이미 동일한 스키마가 있으면 추가하지 않는다
- 새 스키마이면 추가하고 feature openapi의 로컬 정의를 `$ref`로 교체한다

`specs/components.openapi.yaml` 구조 (프로젝트에 맞게 채운다):

```yaml
# {Project Name} — Shared OpenAPI Components
# 모든 feature openapi.yaml이 이 파일의 스키마를 $ref로 참조한다
openapi: "3.0.3"
info:
  title: "{Project} - Shared Components"
  version: "1.0.0"
paths: {}
components:
  schemas:
    # 프로젝트 공통 에러 응답 (예시 — 실제 프로젝트 포맷으로 교체)
    ErrorResponse:
      type: object
      properties:
        code:
          type: string
        message:
          type: string
    # 도메인 리소스 스키마들...
    # (각 feature openapi에서 추출하여 여기에 모은다)
```

---

### [Re-run] openapi.yaml 있음

#### Step 5b: Compute Diff

새 출력과 기존 파일을 비교하여 diff를 출력한다:

```
Changes:
  + paths./api/resource.patch (new endpoint from FSM change)
  ~ paths./api/resource.post.responses.422 (new status code)
  - paths./api/old-resource (removed endpoint)
```

#### Step 6b: Confirm then Overwrite

```
Apply these changes? (y/n)
```

확인 후 덮어쓴다. `specs/components.openapi.yaml`도 필요하면 같이 업데이트한다.

---

## Completion

```
Generated/Updated:
  specs/{d1}/{d2}/{feature}.openapi.yaml
  specs/components.openapi.yaml  (공통 스키마 추가/갱신 시)

TODO (진짜 알 수 없는 경우에만):
  - 도메인 특화 필드로 표준이 없는 경우
  - 외부 시스템 응답 포맷이 불명확한 경우

Next steps:
  /fdd:gen:scenario specs/{d1}/{d2}/{feature}.machine.yaml
```

---

## Constraints

- 알려진 업계 표준(RFC, OAuth 등) 스키마는 완전하게 생성한다 — TODO로 비우지 않는다
- Status code는 story AC에서 직접 추출한다 — 추측하지 않는다
- 공통 스키마는 반드시 `specs/components.openapi.yaml`에 정의하고 `$ref`로 참조한다
- feature openapi에 스키마를 중복 정의하지 않는다
- Re-run 시 반드시 diff를 먼저 보여주고 확인 후에만 덮어쓴다
- **에러 스키마**: `specs/components.openapi.yaml`에서 엔드포인트 성격에 맞는 스키마를 선택한다 (Step 3 참조)
- **성공 응답**: `result: true` 같은 wrapper 없이 엔티티/결과 객체를 직접 반환한다
- **목록 응답**: 내부 API 목록은 `PaginatedResponse`를 사용한다 — `count`는 반드시 `string` 타입 (bigint)
- **에러 코드/메시지**: 프로젝트 에러 코드 레지스트리의 값을 사용한다 — 임의 문자열 금지
