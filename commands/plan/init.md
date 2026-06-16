# /fdd:plan:init — Project Bootstrap

> 초기 구축 단계에서 설명을 다듬으며 반복 실행합니다.
> 실행할 때마다 설명 기반으로 IA 전체를 재구성합니다.
> `fdd.status: complete` FSM은 보존됩니다.

## Input
`$ARGUMENTS` — 1~3문장의 프로젝트 설명 (필수)

`$ARGUMENTS`가 없으면 중단하고 안내한다:
> "프로젝트 설명을 입력해주세요. 예: /fdd:plan:init 임상시험 데이터 관리 솔루션. 피험자 등록, 방문 일정, 데이터 입력, 이상반응 보고를 다룹니다."

Example:
```
# 최초 실행
/fdd:plan:init Clinical trial data management solution.
Covers subject enrollment, visit scheduling, data entry, and adverse event reporting.

# 설명을 다듬어 재실행
/fdd:plan:init Clinical trial data management solution.
Covers subject enrollment, visit scheduling, data entry, adverse event reporting, and query management.
```

---

## Steps

### Step 1: Detect BE/FE Project Location

저장소에서 `package.json` 파일을 탐색한다 (node_modules 제외):
- **BE**: `dependencies`에 `@jnpmedi/cyan`이 있는 디렉토리
- **FE**: `dependencies`에 `@tanstack/react-query`가 있는 디렉토리

감지 실패 시 사용자에게 직접 묻는다. (BE-only 또는 FE-only 프로젝트도 가능)

**프로젝트 모드 결정** — 이후 모든 단계에서 이 모드를 기준으로 동작한다:

| 모드 | 조건 | FSM 관점 |
|------|------|---------|
| **BE-only** | `FDD_FE_PROJECT_PATH` 없음 | 시스템/API 동작 관점 |
| **FE/BE** | `FDD_FE_PROJECT_PATH` 있음 | 사용자 시나리오 관점 |

### Step 2: Create or Update CLAUDE.md

`CLAUDE.md`가 이미 있으면 path config 블록과 `JIRA_PROJECT`만 업데이트한다. 없으면 새로 생성한다.

path config 블록을 채운다:
```
FDD_BE_PROJECT_PATH={detected path}
FDD_FE_PROJECT_PATH={detected path}
JIRA_PROJECT={project key}
```

`$ARGUMENTS`에 `JIRA_PROJECT`가 없으면 사용자에게 묻는다:
> "JIRA 프로젝트 키를 입력해주세요. (예: COMMSVC)"

그 다음 `## Git 워크플로우` 섹션을 CLAUDE.md에 작성한다 (이미 있으면 건너뜀):

```markdown
## Git 워크플로우
- 모든 작업은 JIRA 티켓 기반으로 진행
- **브랜치 명**: `feature/{JIRA_PROJECT}-{NUMBER}-{desc}` (예: `feature/COMMSVC-42-add-user`)
- **PR 제목**: `[{JIRA_PROJECT}-{NUMBER}] Description` (예: `[COMMSVC-42] Add user SCIM endpoint`)
- **PR 본문**: `.github/PULL_REQUEST_TEMPLATE.md` 템플릿을 사용한다
- 작업 시작 전 JIRA에서 티켓을 먼저 생성하고, 해당 티켓 번호를 브랜치명과 PR 제목에 반영
- 상세 가이드: `node_modules/@jnpmedi/claude.fdd/plugins/claude-fdd/guidelines/contribution.md`
- 자동화: `/fdd:dev:start` (티켓+브랜치), `/fdd:dev:pr` (PR 생성)
```

### Step 3: Draft IA

`$ARGUMENTS`에서 IA를 추론한다.

**Breakdown rules:**
- **Domain (d1)**: 주요 비즈니스 영역 (예: `trial`, `data`, `safety`, `auth`)
- **Module (d2)**: Domain 내 독립적인 리소스 또는 기능 그룹 (예: `subject`, `visit`, `entry`, `query`)
- **Feature**: Module 내 독립적인 생명주기를 가진 단위 (예: `enroll`, `schedule`, `submit`, `report`)
- **Actor**: 각 기능을 트리거하는 주체 — 사람 (`Admin`, `Researcher`) 또는 외부 시스템 (`System(IdP)`, `System(EHR)`)

**Draft guidelines:**
- 불확실하면 포함한다 (누락보다 과다 포함이 낫다 — 다음 실행에서 설명을 구체화하여 정리)
- Feature 이름: 간결하게, snake_case (동사 또는 명사)
- 복잡한 흐름은 추측하지 않는다 — 불확실한 story는 `uncertain: true`로 표시

**모드별 Actor 및 Story 작성 기준:**

- **BE-only 모드** (`FDD_FE_PROJECT_PATH` 없음):
  - Actor: 외부 시스템 또는 API 클라이언트 (`System(ServiceName)`, `ApiClient`, `Admin`)
  - Feature: API endpoint 단위로 분리 (예: `create_order`, `get_order`, `cancel_order`)
  - Story action: 시스템 동작 관점 — "POST /orders 요청을 보낸다", "~를 호출한다"

- **FE/BE 모드** (`FDD_FE_PROJECT_PATH` 있음):
  - Actor: 실제 제품 사용자 역할 (`Admin`, `User`, `Manager`, `Customer`)
  - Feature: 사용자가 완결된 하나의 행위로 인식하는 단위 (예: `place_order`, `cancel_order`)
  - Story action: 사용자 행동 관점 — "주문 목록에서 주문하기 버튼을 클릭한다", "~를 입력하고 저장한다"
  - 레이아웃/네비게이션 맥락은 story 문장에 자연스럽게 포함된다
    (예: "주문 목록 화면에서 ~를 클릭한다" → FE 개발자가 페이지 컨텍스트를 story에서 파악)

**Re-run 시 처리 규칙:**
- `fdd.status: placeholder` FSM → 새 설명 기반으로 재생성
- `fdd.status: complete` FSM → 절대 건드리지 않음
- 새 설명에서 사라진 placeholder → 삭제 후보로 제시, 사용자 확인 후 삭제

### Step 4: Update specs/overview.md

`specs/overview.md`가 없으면 생성, 있으면 Description과 Key Domain Terms를 업데이트한다.

Path: `specs/overview.md`

```markdown
# Project Overview

> Draft created by /fdd:plan:init. Evolve with /fdd:plan:amend.

## Description
{$ARGUMENTS verbatim}

## Key Domain Terms
{domain term list extracted from the description — draft}

## Main Actors
{list of actors — draft}

## External Systems
{이 서비스가 연동하는 외부 시스템 목록 — draft}
- System({name}): {역할 설명}
- ...

## Scope Notes
{불확실한 항목 또는 나중에 확인할 사항}
```

### Step 5: Generate/Regenerate Placeholder FSMs

기능별로 placeholder FSM을 생성한다. 이미 있는 placeholder는 새 설명 기반으로 재생성한다.
Path: `specs/{d1}/{d2}/{feature}.machine.yaml`

```yaml
fdd:
  status: placeholder
  description: "{inferred feature description}"
  actors:
    - "{who triggers this feature — e.g. Admin, User, System(ExternalService)}"
  integrations:
    - "{external system this feature calls — e.g. System(PaymentGateway)}"  # 없으면 []
  stories:
    - actor: "{Actor}"
      action: "{행위 — 무엇을 한다}"
      expected: "{기대 결과 — 무엇이 되어야 한다}"
    - actor: "{Actor}"
      action: "{실패/엣지 케이스 행위}"
      expected: "{거부/오류 결과}"
      uncertain: true   # 불확실한 경우에만 표시
  api: []
  draft_notes: "{what was uncertain when drafting}"
id: {feature-name}
initial: initial
states:
  initial: {}
```

**Story 작성 기준** (init 단계):
- `actor`: overview.md의 Actor 목록에서 선택
- `action`: "~가 ~를 한다" 형식 — 구체적일수록 spec이 쉬워짐
- `expected`: 성공/실패 결과를 한 줄로 — 나중에 AC(Acceptance Criteria)의 씨앗이 됨
- happy path 1개 + 주요 실패/엣지 케이스를 최소 1개 이상 포함할 것
- 불확실한 story는 `uncertain: true` 표시 — spec 단계에서 사용자에게 질문

`actors` guidelines (inbound — 이 feature를 trigger하는 주체):
- **FE/BE 모드**: 실제 사용자 역할 이름 — `Admin`, `User`, `Manager`, `Customer` 등
- **BE-only 모드**: 외부 시스템 또는 API 클라이언트 — `System(ServiceName)`, `ApiClient` 등
- IA 다이어그램에서 왼쪽에 배치됨

`integrations` guidelines (outbound — 이 feature가 호출하는 외부 시스템):
- 예: `System(NotificationService)`, `System(PaymentGateway)`, `System(IdentityProvider)` — 이 feature 내부에서 호출
- IA 다이어그램에서 오른쪽에 배치됨 (점선 테두리로 외부 경계 표시)
- 없으면 `[]`으로 명시한다

`api` path guidelines:
- **선택적** — init 단계에서는 자명한 경우에만 채운다. 불확실하면 `api: []`로 두고 `/fdd:plan:spec`에서 확정한다
- 자명한 경우: 표준 프로토콜(SCIM, OAuth 등), 단순 REST CRUD
- `api`는 `method + path` 매핑만 — 요청/응답 스키마는 `/fdd:gen:api`의 역할이다
- **일반 REST 경로**: 소문자만 사용, 단어 구분은 하이픈(`-`)으로 (예: `/users/{id}/sign-in`)
- **업계 표준 경로 예외**: RFC 또는 업계 표준이 대소문자를 명시하는 경우 표준을 따른다 (예: SCIM RFC 7644의 `/Users`, `/Groups`)
- 언더스코어, camelCase 사용 금지

### Step 6: Print IA Summary

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  FDD IA Draft
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Project paths:
  BE: {FDD_BE_PROJECT_PATH}
  FE: {FDD_FE_PROJECT_PATH}

Files created/updated:
  specs/overview.md
  specs/{d1}/{d2}/{feature}.machine.yaml  ({n} placeholder)
  (preserved: {n} complete)
```

다음 형식으로 IA 요약 테이블을 출력한다.

```
domain / module        features          actors                    integrations
─────────────────────────────────────────────────────────────────────────────
{d1} / {d2}           {n} placeholder   {Actor1}, {Actor2}        {System(X)}
{d1} / {d2}           {m}✓ / {n} left   {Actor1}                  —
─────────────────────────────────────────────────────────────────────────────
Total: {N} placeholder / {M} complete
```

- `actors` 열: 해당 module의 모든 FSM에서 수집한 `fdd.actors` 합집합
- `integrations` 열: 해당 module의 모든 FSM에서 수집한 `fdd.integrations` 합집합. 없으면 `—`
- feature 수: placeholder / complete 구분하여 표시
- IA 다이어그램은 `/fdd:plan:viz`에서 확인한다.

```
Next steps:

  설명이 아직 부족하다면:
  /fdd:plan:init {더 구체화된 설명}
  — 설명을 다듬어 다시 실행합니다.

  IA가 충분히 구체화됐다면:
  /fdd:plan:viz
  — 브라우저에서 전체 IA를 시각적으로 검토합니다.

  /fdd:plan:spec
  — FSM을 하나씩 정의합니다: placeholder → complete.
```

---

## Constraints

- `fdd.status: complete`인 FSM은 절대 건드리지 않는다
- `CLAUDE.md`가 이미 있으면 path config 블록과 `JIRA_PROJECT`만 업데이트한다 (나머지는 보존)
- 초안 품질보다 **속도와 전체 커버리지**를 우선한다
- 불확실한 부분은 삭제하지 않고 `draft_notes`에 기록한다
- Story는 반드시 `actor` + `action` + `expected` 구조로 작성한다 — 단순 문자열 금지
- 일반 API 경로는 소문자 + 하이픈만 사용 (`/user-profiles/{id}`) — 언더스코어·camelCase 금지
- 업계 표준이 대소문자를 명시하는 경로는 표준을 따른다
- `$ARGUMENTS` 없이 실행하면 반드시 중단하고 설명 입력을 요청한다
