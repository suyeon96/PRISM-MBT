# PRISM Agent — Slash Command Guide

> **PRISM** = **P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix.
> 5단계 Agent paradigm 으로 자연어 spec 을 검증된 코드 + traceable evidence 로 분해한다.
> 이 문서는 PRISM 의 production 진입점 — `commands/` 슬래시 커맨드 — 사용법을 다룬다.
> 아키텍처/스키마 상세는 `PIPELINE.md`, paradigm 정의는 `CLAUDE.md §8` 참조.
>
> **paradigm 의 작동 범위와 한계** 는 [`paradigm-limits.md`](./paradigm-limits.md) 에
> 두 도메인 실측 evidence 와 함께 박제. 새 도메인 적용 전 필독.

---

## 1. PRISM 5단계 ↔ 슬래시 커맨드 한눈

| 단계 | 역할 | 슬래시 커맨드 | 산출물 |
|:-:|---|---|---|
| **P** | 요구사항 분해 + ambiguity 검출 | `/fdd:plan:spec` Step 3a | `1_analysis.json` |
| **R** | FSM 정련 + Validator (saga 재시도) | `/fdd:plan:spec` Step 4a + 6a | `2_fsm.json` (+ `2_attempts/`) |
| **I** | MBT 경로 통합 (algorithmic) | `/fdd:gen:scenario` | `3_test_plan.json` |
| **S** | SUT 실행 + 결과 수집 | `/fdd:gen:be` (BE) / `/fdd:gen:fe` (FE+BE) | `4a_be_execution.json` / `4b_fe_execution.json` |
| **M** | Evidence 매트릭스 | `/fdd:eval:traceability` | `5_traceability.md` |

부가:
- `/fdd:eval:metrics` — §6 의 6 지표 계산 (B1 vs 현재 feature, **password-reset 한정**)
- `/fdd:plan:init` · `:amend` · `:review` · `:viz` · `:ui` · `:wireframe` — Refine 전후 보조 커맨드
- `/fdd:gen:api` · `:test` — Integrate / Simulate 보조

---

## 2. 사전 준비

```bash
# 1. 의존성
npm install

# 2. (LLM 호출이 있는 단계 — P, R) 환경변수
export ANTHROPIC_API_KEY=sk-ant-...

# 3. (선택) pipeline 출력 위치 override
export FDD_PIPELINE_ROOT=/path/to/custom/pipeline   # default: ./pipeline

# 4. 검증
npx tsx scripts/pipeline/cli.ts --help
npx vitest run scripts/pipeline/emit.test.ts          # 12 passing
```

CLAUDE.md 의 `FDD_BE_PROJECT_PATH` / `FDD_FE_PROJECT_PATH` 가 비어있으면 `/fdd:plan:init` 또는 `gen:*` 가 자동 감지 후 채워 넣는다.

---

## 3. Quickstart — 새 feature 한 개를 끝까지

가정: `specs/trial/subject/enroll.machine.yaml` placeholder 가 이미 있다 (`/fdd:plan:init` 또는 `/fdd:plan:amend` 가 생성).

```
[P + R]  /fdd:plan:spec specs/trial/subject/enroll.machine.yaml
         → ambiguity clarify (3a)
         → FSM 설계 + 검증 (4a + 6a, 필요 시 saga 재시도)
         → 저장 + Step 8 emit
         결과:  pipeline/trial/subject/enroll/{1_analysis,2_fsm,2_fsm_meta}.json
                + manifest.json (stages "1_analysis", "2_fsm")

         /fdd:gen:api specs/trial/subject/enroll.machine.yaml
         → OpenAPI 정의 (S 단계 전제조건)

[I]      /fdd:gen:scenario specs/trial/subject/enroll.machine.yaml
         → @xstate/test 결정적 경로 열거
         → controller.test.ts (BE) + ui.test.tsx (FE+BE) 하네스 생성
         → Step 5 emit
         결과:  pipeline/trial/subject/enroll/3_test_plan.json
                + manifest stage "3_test_plan" (model=null, algorithmic)

[S - BE]  /fdd:gen:be specs/trial/subject/enroll.machine.yaml
         → BE 코드 생성 + E2E 테스트 fix loop (최대 10회)
         → Step 6 emit (실패 시에도)
         결과:  pipeline/trial/subject/enroll/4a_be_execution.json
                + manifest stage "4a_be_execution"

[S - FE]  /fdd:gen:fe specs/trial/subject/enroll.machine.yaml      ← FE+BE 모드 한정
         → FE 코드 생성 + UI 테스트 fix loop
         → Step 7 emit
         결과:  pipeline/trial/subject/enroll/4b_fe_execution.json

[M]      /fdd:eval:traceability trial/subject/enroll
         → stage 1-4 로드 → renderTraceability → 5_traceability.md
         결과:  pipeline/trial/subject/enroll/5_traceability.md
                + manifest stage "5_evidence"
```

`/fdd:eval:traceability` 실행 후 다음으로 결과 확인:
```bash
cat pipeline/trial/subject/enroll/5_traceability.md
cat pipeline/trial/subject/enroll/manifest.json | jq '.stages | keys'
```

---

## 4. 단계별 깊이 — 입력/출력/주의

### P · Parse — `/fdd:plan:spec` Step 3a

**역할**: spec 의 자연어를 structured `Requirement` 로 분해 + ambiguity 검출 + 사용자 답변으로 `resolved_assumption` 기록.

| 항목 | 값 |
|---|---|
| LLM | claude-opus-4-7 (기본) |
| Temperature | **0.3** (대안 생성용) |
| 출력 스키마 | `SpecAnalysisZ` (`agents/types.ts`) |
| 파일 | `pipeline/{feature}/1_analysis.json` |

주의: `uncertain: true` story 와 `draft_notes` 가 ambiguity 후보. 사용자가 "스킵" 입력 시 clarify 단계 건너뛰지만 ambiguity 는 빈 배열로 저장된다.

### R · Refine — `/fdd:plan:spec` Step 4a + Step 6a

**역할**: SpecAnalysis → FSM 설계 (4a) → 구조 검증 (6a). 검증 실패 시 reasons 를 prompt 에 주입해 재호출 (saga, 최대 1회). Abort 시 `2_fsm.json` 미생성, `2_attempts/` 만 흔적으로 남음.

| 항목 | 값 |
|---|---|
| LLM | claude-opus-4-7 |
| Temperature | **0** (결정성) |
| 출력 스키마 (normalized) | `FSMCandidateZ` |
| 출력 스키마 (FDD sidecar) | `FsmMetaZ` (stories/api/actors) |
| 파일 | `2_fsm.json` + `2_fsm_meta.json` (+ saga 시 `2_attempts/attempt{n}.json`) |

주의: `2_fsm.json` 에 stories/api/actors 포함 금지 — baseline2/3 과의 비교 공정성이 깨진다. 항상 sidecar 분리.

### I · Integrate — `/fdd:gen:scenario`

**역할**: `@xstate/test` 로 모든 경로를 수학적으로 열거 + scenarios.yaml + 테스트 하네스 생성 + TestPlan emit. **LLM 추론 없음**.

| 항목 | 값 |
|---|---|
| 알고리즘 | `npx fdd-enumerate-paths` + 결정론적 매핑 |
| 출력 스키마 | `TestPlanZ` |
| 파일 | `3_test_plan.json` |

주의:
- `coverage_summary.transitions_total` 의 SSOT 는 `pipeline/{feature}/2_fsm.json` — FSM YAML 재파싱하지 않음
- `dead_path` (story null) 도 paths 에 포함 — 제외 시 coverage 통계 왜곡
- `llm` 필드 절대 포함 금지 (algorithmic stage)

### S · Simulate — `/fdd:gen:be` Step 6 / `/fdd:gen:fe` Step 7

**역할**: 생성된 코드를 테스트하네스로 실행 → 결과를 `ExecutionReport` 로 수집.

| 항목 | BE | FE |
|---|---|---|
| 러너 | jest / vitest | vitest |
| 출력 파일 | `4a_be_execution.json` | `4b_fe_execution.json` |
| `defects_detected` | BUG-N 카탈로그 매칭 (있으면) | 항상 빈 배열 (FE 결함 카탈로그 없음) |

주의:
- 테스트 fix loop 가 10회 강제 중단되어도 마지막 결과를 emit (실패 흔적도 evidence)
- `llm` 필드 포함 금지 — 코드 생성에 LLM 이 쓰였더라도 stage 4 는 "실행 결과 수집"
- FE+BE 양쪽 모두 있으면 `/fdd:eval:traceability` 가 `results` 와 `defects_detected` 를 union, `pass_rate` 재계산

### M · Matrix — `/fdd:eval:traceability`

**역할**: stage 1-4 산출물을 로드해 Requirement ↔ FSM transition ↔ Test path ↔ Defect 체인을 6 섹션 markdown 으로 정리.

| 항목 | 값 |
|---|---|
| 내부 호출 | `agents/evidenceCollector.renderTraceability(artifacts)` 재사용 |
| 출력 파일 | `5_traceability.md` |
| 추가 효과 | manifest 에 `5_evidence` stage 항목 |

stage 1-4 중 하나라도 빠지면 중단 — incomplete markdown 으로 비교 왜곡을 막는다.

---

## 5. 결과 보기

### 5.1 디렉토리 트리

```bash
find pipeline/{feature} -type f | sort
# pipeline/{feature}/1_analysis.json
# pipeline/{feature}/2_attempts/attempt1.json         (saga 발생 시)
# pipeline/{feature}/2_fsm.json
# pipeline/{feature}/2_fsm_meta.json
# pipeline/{feature}/3_test_plan.json
# pipeline/{feature}/4a_be_execution.json
# pipeline/{feature}/4b_fe_execution.json             (FE+BE)
# pipeline/{feature}/5_traceability.md
# pipeline/{feature}/manifest.json
# pipeline/{feature}/prompts/{sha12}.txt              (시스템 프롬프트 dedup)
```

### 5.2 manifest 상태

```bash
jq '.stages | keys' pipeline/{feature}/manifest.json
# ["1_analysis", "2_fsm", "3_test_plan", "4a_be_execution", "5_evidence"]

jq '.total_cost_usd, .fsm_source_hash' pipeline/{feature}/manifest.json
```

### 5.3 6 지표 (password-reset 한정)

```bash
/fdd:eval:metrics {feature}
# 또는 직접:
echo '{"feature":"password/reset"}' | npx tsx scripts/pipeline/cli.ts metrics
```

stdout JSON 의 6 지표:
- `1_model_completeness` — 상태 집합 jaccard
- `2_transition_omission` — 1 - 전이 jaccard
- `3_ambiguity_detection` — `spec/ambiguity_keys.json` hit rate
- `4_test_coverage` — test paths 가 B1 transitions 를 커버한 비율
- `5_defect_detection` — SUT 직접 실행 → BUG-N 탐지율
- `6_human_correction_effort` — normalized levenshtein vs B1

---

## 6. Incremental 사용 패턴

```
신규 프로젝트 부트스트랩:    /fdd:plan:init "<1-3 문장 설명>"
신규 기능 추가:               /fdd:plan:amend add <feature>
다음 placeholder 정의:        /fdd:plan:spec                       (대화형)
특정 FSM 정의:                /fdd:plan:spec specs/.../{feature}.machine.yaml
IA/FSM 검토 (수정 없음):       /fdd:plan:review
FSM 시각화 (브라우저):         /fdd:plan:viz
(FE+BE) UI 컴포넌트 구조:     /fdd:plan:ui   specs/.../{feature}.machine.yaml
(FE+BE) 와이어프레임:          /fdd:plan:wireframe specs/.../{feature}.machine.yaml

OpenAPI:                       /fdd:gen:api      specs/.../{feature}.machine.yaml
테스트 하네스 (I):             /fdd:gen:scenario specs/.../{feature}.machine.yaml
BE 구현 + Simulate:            /fdd:gen:be       specs/.../{feature}.machine.yaml
FE 구현 + Simulate (FE+BE):   /fdd:gen:fe       specs/.../{feature}.machine.yaml
Service unit tests:            /fdd:gen:test     specs/.../{feature}.machine.yaml

Evidence:                      /fdd:eval:traceability {feature}
Metrics (password-reset):     /fdd:eval:metrics       {feature}
```

---

## 7. 자주 막히는 곳

| 증상 | 원인 | 해결 |
|---|---|---|
| `placeholder FSM` 경고 | `fdd.status: placeholder` 인 FSM 에 gen:* 호출 | `/fdd:plan:spec` 먼저 |
| `OpenAPI 없음` | `gen:scenario` / `gen:be` 가 OpenAPI 필요 | `/fdd:gen:api` |
| `scenarios 없음` | `gen:be` 전에 하네스 부재 | `/fdd:gen:scenario` |
| `controller.test.ts 없음` | BE 하네스 부재 | `/fdd:gen:scenario` 재실행 |
| `ui_spec.yaml 없음` (FE+BE) | UI 구조 미확정 | `/fdd:plan:ui` |
| `Stale 감지` | `@fdd-source-hash` 와 FSM 파일 hash 불일치 | `/fdd:gen:scenario` 재실행 |
| `pipeline/{feature}/2_fsm.json` 없음 | plan:spec 의 Step 8 emit 누락 (구버전) | `/fdd:plan:spec` 재실행 |
| 6 지표 모두 0 또는 1 saturate | `2_fsm.json` events 가 B1 canonical set 과 불일치 | password-reset 외 도메인에서는 정상 — `/fdd:eval:metrics` 의 Domain Check 경고 참조 |
| traceability 가 `Defect 0/3` | event canonicalization mismatch (LLM 이 `SUBMIT_TOKEN_VALID` 대신 `SUBMIT_TOKEN`+`TOKEN_VALID` 분리) | `/fdd:plan:spec` 에서 event 명을 SUT canonical set 에 맞춘 후 재실행 |

---

## 8. CLI 직접 호출 (debug / scripting)

슬래시 커맨드를 거치지 않고 직접 CLI 를 쓰면 디버깅이 빠르다.

```bash
# 7 액션
echo '<EmitStageInput JSON>'  | npx tsx scripts/pipeline/cli.ts emit-stage
echo '{...attempt...}'        | npx tsx scripts/pipeline/cli.ts emit-fsm-attempt
echo '{...meta...}'           | npx tsx scripts/pipeline/cli.ts emit-fsm-meta
echo '{...evidence...}'       | npx tsx scripts/pipeline/cli.ts emit-evidence
echo '{"feature":"..."}'      | npx tsx scripts/pipeline/cli.ts traceability
echo '{"feature":"..."}'      | npx tsx scripts/pipeline/cli.ts metrics
npx tsx scripts/pipeline/cli.ts sha12-file path/to/file.yaml

# 기존 orchestrator 출력을 pipeline 으로 옮기기 (검증용)
npx tsx scripts/pipeline/replay_agent_run.ts results/agent_run_<ts> password/reset
```

각 액션은 stdout 으로 결과 JSON, 실패 시 stderr + exit 1.

---

## 9. 참조

- **paradigm 정의**: `CLAUDE.md §8` — PRISM Agent ↔ commands 대응 표
- **아키텍처/스키마**: `PIPELINE.md` — manifest / saga / dedup 동작
- **코드 (research)**: `agents/` — orchestrator + 5 단계 구현체
- **6 지표 정의**: `evaluation/metrics.ts`
- **결함 카탈로그**: `evaluation/defect_catalog.ts`
- **테스트**: `scripts/pipeline/emit.test.ts` (`npx vitest run scripts/pipeline/`)
