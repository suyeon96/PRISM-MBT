# /fdd:plan:viz — Visualize IA & FSMs

> `specs/` 디렉토리의 FSM을 브라우저에서 시각적으로 확인합니다.

## Input
`$ARGUMENTS` — (무시됨)

---

## Steps

### Step 1: Run fdd-viz

**환경 판별 후 실행:**
- `src/tools/fdd-viz/` 존재 → 플러그인 개발 모드 → `npm run dev:viz`
- 그 외 → 소비자 프로젝트 → `npx fdd-viz`

**자동 해결 (Self-Healing)** — 서버 시작이 실패하면 사용자에게 묻지 않고 직접 해결한다:

| 증상 | 해결 |
|------|------|
| `EADDRINUSE` | `lsof -ti:3701 \| xargs kill` 후 재실행 |
| `Cannot find module` | `npm install` 후 재실행 |
| `dist/` 미존재 | `npm run compile` 후 재실행 |

**시작 확인**: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3701` → `200`이어야 한다.
200이 아니면 위 표를 순서대로 시도한다. 3회 시도 후에도 실패 시에만 사용자에게 보고한다.

### Step 2: Completion

```
FDD Viz  →  http://localhost:3701
Specs    →  /path/to/specs
Press Ctrl+C to stop.
```

---

## Viewer Features

- **IA 그래프**: 전체 Domain/Module/feature 구조 (클릭 → 해당 FSM으로 이동)
- **FSM 다이어그램**: 각 `fdd.status: complete` FSM의 상태 전이 그래프 (drag: pan, dblclick: fit)
- **Story 카드**: 각 story의 actor, action, precondition, path, AC를 카드 형태로 표시
- **Terminal state 색상**: 2xx → 초록, 4xx → 노란, 5xx → 빨강
- **사이드바**: Domain별 accordion, feature 검색
- **`fdd.status: placeholder`**: "구체화 필요" 표시

---

## What to Review

브라우저에서 다음 항목을 검토한다:

### IA 그래프
- [ ] Domain/Module 구조가 기획 의도와 일치하는가?
- [ ] Actor → Module → 외부 시스템 연결이 올바른가?
- [ ] 누락된 feature(placeholder)가 있는가? → `/fdd:plan:spec`으로 구체화

### FSM 다이어그램 (complete FSM마다)
- [ ] 모든 story에 대응하는 경로가 diagram에 존재하는가?
- [ ] terminal state의 색상이 story 결과(성공/실패)와 일치하는가?
- [ ] 불필요한 상태나 누락된 전이가 없는가?

### Story 카드 (complete FSM마다)
- [ ] precondition이 명확한가? (빈값 없음)
- [ ] path가 FSM diagram의 실제 전이를 정확히 반영하는가?
- [ ] AC가 구체적이고 테스트 가능한가? (모호한 서술 없음)

문제가 있으면 → `/fdd:plan:spec {파일}` 으로 수정
모두 이상 없으면 → 아래 파이프라인으로 진행

---

## Next Steps (전체 파이프라인)

```
완료된 FSM 1개 기준:

  [BE-only]
  1. /fdd:gen:api      {specs/.../feature.machine.yaml}  — OpenAPI 계약 생성
  2. /fdd:gen:scenario  {specs/.../feature.machine.yaml}  — 테스트 시나리오 + harness 생성
  3. /fdd:gen:be        {specs/.../feature.machine.yaml}  — BE 구현 생성
  4. /fdd:gen:test      {specs/.../feature.machine.yaml}  — service layer unit test 생성

  [FE+BE — plan:ui를 gen:api 이전에 먼저 실행]
  0. /fdd:plan:ui         {specs/.../feature.machine.yaml}  — 컴포넌트 구조 확정
  0.5 /fdd:plan:wireframe {specs/.../feature.machine.yaml}  — 시각적 레이아웃 확정 (선택)
  1. /fdd:gen:api         {specs/.../feature.machine.yaml}  — OpenAPI 계약 생성
  2. /fdd:gen:scenario    {specs/.../feature.machine.yaml}  — API E2E + UI 인터랙션 테스트 생성
  3. /fdd:gen:be        {specs/.../feature.machine.yaml}  — BE 구현 생성
     /fdd:gen:fe        {specs/.../feature.machine.yaml}  — FE 구현 생성
  4. /fdd:gen:test      {specs/.../feature.machine.yaml}  — service layer unit test 생성

placeholder FSM이 남아있는 경우:
  /fdd:plan:spec  — 미완성 FSM 구체화 후 위 파이프라인 반복
```

---

## Constraints

- 서버 실행 중에만 동작 (CDN mermaid.js 필요 — 인터넷 연결)
- FSM 파일 변경 후에는 브라우저 새로고침 (F5)
- `specs/viz/index.html` 같은 정적 파일은 더 이상 생성하지 않음
