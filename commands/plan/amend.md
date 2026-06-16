# /fdd:plan:amend — Amend IA

> IA가 확정된 이후, 신규 기능 추가나 기존 기능 변경이 필요할 때 사용합니다.
> 초기 구축(init) 단계가 아닌, 프로젝트 운영 중 변경 시점(예: v1.1)에 실행합니다.
> `fdd.status: complete` FSM은 절대 건드리지 않습니다.

## Input
`$ARGUMENTS` — 추가하거나 변경할 내용 (필수)

`$ARGUMENTS`가 없으면 중단하고 안내한다:
> "변경 내용을 입력해주세요. 예: /fdd:plan:amend add adverse event follow-up feature"

Examples:
```
/fdd:plan:amend add adverse event follow-up
/fdd:plan:amend rename trial/subject/create to trial/subject/enroll
/fdd:plan:amend remove trial/visit/reschedule — merged into create
```

---

## Steps

### Step 1: Load Current Context

다음 파일들을 읽는다:
- `specs/overview.md` — 프로젝트 컨텍스트
- `specs/` 하위 모든 `*.machine.yaml` — 현재 전체 IA

IA 현황을 파악한다:
- `fdd.status: placeholder` — 아직 정의되지 않은 FSM
- `fdd.status: complete` — 이미 정의된 FSM, **절대 수정/삭제 불가**

### Step 2: Interpret $ARGUMENTS

`$ARGUMENTS`에서 요청된 변경 내용을 파악한다:

- **add {feature}**: 새 placeholder FSM 추가
- **rename {old} to {new}**: 파일명 변경 + FSM id 업데이트
- **remove {feature}**: placeholder FSM 삭제 (complete는 삭제 불가)
- 복합 변경: 각각 순서대로 처리

변경 내용이 기존 IA와 충돌하는지 확인한다:
- 추가하려는 기능이 이미 존재하면 알린다
- complete FSM에 대한 변경/삭제 요청은 Step 2.5의 하위 호환성 검사 후 처리한다

### Step 2.5: Backward Compatibility Check

변경 사항을 적용하기 전에 하위 호환성을 검사한다.

#### API 하위 호환성 (critical — 반드시 확인)

API는 한 번 배포되면 클라이언트가 의존하게 된다. 조용히 제거하거나 변경하는 것("잠수함 패치")은 절대 허용되지 않는다.

| 변경 유형 | 위험도 | 처리 |
|---|---|---|
| complete FSM **제거** (API 있음) | 🔴 BREAKING | 기존 엔드포인트 소멸 — 사용자 확인 필수 |
| complete FSM **rename** — `fdd.api` 경로도 변경 | 🔴 BREAKING | API 경로 변경 → 기존 클라이언트 404 — 사용자 확인 필수 |
| complete FSM **rename** — 파일/id 만 변경 (fdd.api 경로 유지) | ✅ SAFE | API 경로는 `fdd.api`에 명시 — 파일명 변경만으로는 API 영향 없음 |
| complete FSM **domain/module 이동** | 🟡 주의 | `fdd.api` 경로가 유지되는지 확인 필요 |
| placeholder FSM 제거/rename | ✅ SAFE | 아직 배포 전 — 하위 호환 영향 없음 |
| 새 FSM 추가 | ✅ SAFE | 새 엔드포인트 추가 — 하위 호환 |

**Breaking change 감지 시 확인 메시지:**

```
[경고] API 하위 호환성 위반 가능성
────────────────────────────────────
  영향받는 엔드포인트: {method} {path}
  (출처: specs/{d1}/{d2}/{feature}.machine.yaml → fdd.api)

  이 엔드포인트를 사용하는 클라이언트가 있다면 즉시 오류가 발생합니다.

  옵션:
    A) 완전 제거  — 클라이언트 오류 감수 (major 버전 업 권장)
    B) Deprecated — FSM에 deprecated 상태를 추가하여 일정 기간 유지
                    (/fdd:plan:spec으로 deprecated 흐름 추가 후 제거)
    C) 취소

  선택 (A/B/C):
```

옵션 B 선택 시: 제거하지 않고 완료 후 `/fdd:plan:spec`으로 deprecated 처리를 안내한다.

#### FE 하위 호환성

- complete FSM을 제거하면 사용자에게 기능이 사라진다. 사용자 확인을 받는다:
  ```
  [안내] '{feature}' 기능이 제거됩니다.
  이 기능을 사용하는 사용자는 해당 UI가 사라지게 됩니다.
  계속하시겠습니까? (y/n)
  ```
- placeholder FSM 제거는 아직 배포 전이므로 별도 경고 없이 진행한다.

---

### Step 3: Apply Changes

각 변경 사항을 처리한다.

**Add — 새 placeholder FSM 생성:**
```yaml
fdd:
  status: placeholder
  description: "{inferred feature description}"
  actors:
    - "{who triggers this feature}"
  integrations:
    - "{external system this feature calls}"  # 없으면 []
  stories:
    - actor: "{Actor}"
      action: "{행위 — 무엇을 한다}"
      expected: "{기대 결과 — 무엇이 되어야 한다}"
    - actor: "{Actor}"
      action: "{실패/엣지 케이스 행위}"
      expected: "{거부/오류 결과}"
  api: []
  draft_notes: "{불확실한 항목}"
id: {feature-name}
initial: initial
states:
  initial: {}
```

**Rename — 파일명 변경 + FSM id 업데이트:**
- `specs/{d1}/{d2}/{old}.machine.yaml` → `specs/{d1}/{d2}/{new}.machine.yaml`
- 파일 내 `id:` 필드 업데이트
- complete FSM rename은 사용자 확인 후 진행 (내용은 보존, 파일명만 변경)
- 연관 파일이 존재하면 같이 rename한다:
  - `{old}.openapi.yaml` → `{new}.openapi.yaml`
  - `{old}.scenarios.yaml` → `{new}.scenarios.yaml`

**Remove — FSM 삭제:**
- complete FSM 삭제는 Step 2.5 사용자 확인 후에만 처리한다 (option A 선택 시)
- placeholder 삭제 전 확인을 받는다

### Step 4: Print Result Summary

```
IA amend result:

  Added:   specs/{d1}/{d2}/{feature}.machine.yaml
  Renamed: specs/{d1}/{d2}/{old}.machine.yaml → {new}.machine.yaml
  Removed: specs/{d1}/{d2}/{feature}.machine.yaml

Current IA: placeholder {n} / complete {n}

Next steps:
  /fdd:plan:spec specs/{d1}/{d2}/{feature}.machine.yaml
  — 새로 추가된 FSM을 정의합니다.
```

---

## Constraints

- `fdd.status: complete` FSM 변경/삭제는 반드시 Step 2.5 하위 호환성 확인 후에만 진행한다
- `$ARGUMENTS` 없이 실행하면 반드시 중단하고 변경 내용 입력을 요청한다
- 전체 IA 재검토나 재생성은 하지 않는다 — 그것은 `/fdd:plan:init`의 역할이다
- placeholder에 states/transitions를 채우지 않는다 — 그것은 `/fdd:plan:spec`의 역할이다
- `specs/overview.md`는 변경 사항을 반영하여 업데이트할 수 있다
- **complete FSM 제거/rename 시 API가 있으면 반드시 Step 2.5의 확인 절차를 거친다** — 조용히 처리하지 않는다
- placeholder FSM은 아직 배포 전이므로 하위 호환 검사 없이 처리할 수 있다
