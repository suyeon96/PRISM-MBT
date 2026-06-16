# /fdd:dev:pr — Create Pull Request

> 현재 브랜치에서 PR을 생성합니다.
> 브랜치명에서 JIRA 티켓 번호를 자동 추출하고, `.github/PULL_REQUEST_TEMPLATE.md`를 본문으로 사용합니다.

## Input

`$ARGUMENTS` — (선택) PR 제목 설명. 생략하면 커밋 목록에서 자동 추론.

Examples:
```
/fdd:dev:pr
/fdd:dev:pr Add SCIM user creation endpoint
```

---

## Steps

### Step 1: Load Config & Validate

`CLAUDE.md`에서 `JIRA_PROJECT`를 읽는다.

현재 브랜치를 확인한다:
```bash
git branch --show-current
```

브랜치명 패턴 `feature/{JIRA_PROJECT}-{NUMBER}-{desc}`에서 티켓 번호를 추출한다.

패턴 불일치 시 경고 후 수동 입력받는다:
```
현재 브랜치가 feature/{JIRA_PROJECT}-{NUMBER}-* 패턴이 아닙니다.
JIRA 티켓 번호를 입력해주세요 (예: COMMSVC-42):
```

### Step 2: Get Commit Summary

main 브랜치 이후 커밋 목록을 확인한다:
```bash
git log master..HEAD --oneline
```

`$ARGUMENTS`가 없으면 커밋 목록을 바탕으로 PR 제목 설명을 추론한다.

### Step 3: Read PR Template

`.github/PULL_REQUEST_TEMPLATE.md`를 읽는다.
없으면 빈 본문으로 진행하고 경고를 출력한다.

### Step 4: Confirm PR Details

사용자에게 확인을 받는다:

```
PR 정보:
  제목: [{JIRA_PROJECT}-{NUMBER}] {description}
  브랜치: {branch} → master
  본문: .github/PULL_REQUEST_TEMPLATE.md 템플릿 사용

이대로 PR을 생성할까요? (y / 제목 수정 내용 입력):
```

### Step 5: Create PR

확인 후 PR을 생성한다:

```bash
gh pr create \
  --title "[{JIRA_PROJECT}-{NUMBER}] {description}" \
  --body "$(cat .github/PULL_REQUEST_TEMPLATE.md)"
```

생성된 PR URL을 출력하고 안내한다:

```
PR 생성 완료: {PR URL}

PR 본문에 템플릿 플레이스홀더가 남아있습니다.
GitHub에서 PR을 열어 내용을 직접 채워주세요.
```

---

## Constraints

- PR 생성 전 반드시 사용자 확인을 받는다
- `.github/PULL_REQUEST_TEMPLATE.md`가 있으면 반드시 본문에 사용한다 — 임의 작성 금지
- PR 제목 형식 `[{JIRA_PROJECT}-{NUMBER}] Description` 필수
- `gh` CLI가 없으면 중단하고 설치를 안내한다: `brew install gh`
- main/master로 직접 push가 아닌 PR로만 merge한다
