# /fdd:dev:start — Start Feature Work

> JIRA 티켓을 생성하고 브랜치를 만듭니다.
> 작업 시작 시 매번 실행합니다.

## Input

`$ARGUMENTS` — (선택) 작업 설명. 생략하면 대화형으로 입력.

Examples:
```
/fdd:dev:start                                      # 대화형
/fdd:dev:start add SCIM user creation endpoint
```

---

## Steps

### Step 1: Load Config

`CLAUDE.md`에서 `JIRA_PROJECT`를 읽는다.
없으면 중단하고 안내한다:
> "`JIRA_PROJECT`가 없습니다. `/fdd:plan:init`을 먼저 실행하세요."

### Step 2: Collect Description

`$ARGUMENTS`가 없으면 작업 설명을 묻는다:

```
어떤 작업인지 간략히 설명해주세요:
```

### Step 3: Create JIRA Ticket

`jira` CLI 설치 여부를 확인한다 (`which jira`).

**CLI 있는 경우:**
```bash
jira issue create \
  --project {JIRA_PROJECT} \
  --summary "{description}" \
  --type Task \
  --no-input
```

생성된 티켓 번호를 확인한다 (예: `COMMSVC-42`).

**CLI 없는 경우** — 수동 입력받는다:
```
jira CLI가 없습니다. JIRA에서 직접 티켓을 생성한 후 번호를 입력해주세요:
티켓 번호 (예: COMMSVC-42):
```

### Step 4: Derive Branch Name

`{description}`을 kebab-case 영어로 변환하여 브랜치명을 생성한다.

브랜치명 미리보기를 출력하고 확인받는다:

```
브랜치명: feature/{JIRA_PROJECT}-{NUMBER}-{desc}
이대로 진행할까요? (y / 수정 내용 입력):
```

### Step 5: Create Branch

```bash
git checkout -b feature/{JIRA_PROJECT}-{NUMBER}-{desc}
```

### Step 6: Print Result

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Feature work started
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  JIRA  : {JIRA_PROJECT}-{NUMBER}
  Branch: feature/{JIRA_PROJECT}-{NUMBER}-{desc}

Next:
  작업을 완료한 후 PR을 생성합니다:
  /fdd:dev:pr
```

---

## Constraints

- `JIRA_PROJECT`가 없으면 반드시 중단한다
- `jira` CLI 없이는 수동 입력을 받는다 — 자동 생성 시도하지 않는다
- 브랜치명은 반드시 `feature/` 접두사를 사용한다
- `{desc}`는 kebab-case 영어로 변환한다 (예: `add-scim-user`)
- 브랜치 생성 전 반드시 사용자 확인을 받는다
