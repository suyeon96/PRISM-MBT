# Pipeline Architecture — PRISM Agent paradigm

> 이 문서는 **PRISM** Agent 5단계 paradigm 과 `commands/` 슬래시 커맨드 진입점, 그 산출물 (`pipeline/{feature}/`) 의 스키마/흐름을 정리한다.
> PRISM = **P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix — 자연어 spec 을 측정 가능한 evidence 로 분해한다는 비유.
> Agent 의 가치는 단순한 정수치 향상이 아니라 traceability · saga compensation · plug-in 가능성이며, 이 문서는 그 plug-in 주장을 코드로 구현한 결과물을 기술한다.

---

## 1. 왜 — 같은 paradigm, 다른 진입점

PRISM Agent (`agents/orchestrator.ts`) 는 단일 spec.md → 단일 run 의 형태로 작동하는 research 파이프라인이다. `commands/` 는 동일한 5단계 흐름을 **production FDD 개발 워크플로우** 에 incremental 하게 끼워넣은 것이다. 두 진입점은 같은 evidence 형태 (`pipeline/{feature}/`) 로 떨어뜨려 동일한 평가 파이프라인으로 비교 가능하다.

| 단계 | 코드 (research) | commands 진입점 (production) |
|:-:|---|---|
| **P**arse | `agents/requirementAnalyzer.ts` | `/fdd:plan:spec` (Step 3a clarify) |
| **R**efine | `agents/fsmGenerator.ts` (saga 1회) | `/fdd:plan:spec` (Step 4a + Step 6a) |
| **I**ntegrate | `agents/mbtGenerator.ts` (algorithmic) | `/fdd:gen:scenario` (`@xstate/test`) |
| **S**imulate | `agents/testExecutor.ts` | `/fdd:gen:be` (Step 6) / `/fdd:gen:fe` (Step 7) |
| **M**atrix | `agents/evidenceCollector.ts` | `/fdd:eval:traceability` |
| (§6 metrics) | `evaluation/metrics.ts` | `/fdd:eval:metrics` |

---

## 2. 디렉토리 모양

```
pipeline/
  {feature_path}/                      ← 예: trial/subject/enroll, password/reset
    manifest.json                      ManifestZ — stages 메타 누적
    prompts/{sha12}.txt                시스템 프롬프트 dedup 저장
    1_analysis.json                    SpecAnalysisZ
    2_fsm.json                         FSMCandidateZ  (normalized, 비교용)
    2_fsm_meta.json                    FsmMetaZ       (FDD 전용 sidecar)
    2_attempts/attempt{n}.json         FsmAttemptZ    (saga 흔적)
    3_test_plan.json                   TestPlanZ
    4a_be_execution.json               ExecutionReportZ  (BE)
    4b_fe_execution.json               ExecutionReportZ  (FE — FE+BE 모드)
    5_traceability.md
```

루트 경로는 `FDD_PIPELINE_ROOT` 환경변수로 override 가능 (default `pipeline`).

---

## 3. 스키마 (`scripts/pipeline/schema.ts`)

`agents/types.ts` 의 4 스키마를 그대로 재사용 + pipeline 전용 wrapper 4 개.

| 스키마 | 출처 | 용도 |
|---|---|---|
| `SpecAnalysisZ` | agents/types | 1_analysis |
| `FSMCandidateZ` | agents/types | 2_fsm (normalized — stories/api/actors 제외) |
| `TestPlanZ` | agents/types | 3_test_plan |
| `ExecutionReportZ` | agents/types | 4a / 4b |
| `ManifestZ` | pipeline 신규 | manifest.json (stages × StageMetaZ) |
| `StageMetaZ` | pipeline 신규 | stage 별 ts/model/temp/attempts/cost/prompt_hash |
| `FsmMetaZ` | pipeline 신규 | 2_fsm_meta — stories/api/actors (FDD 전용) |
| `FsmAttemptZ` | pipeline 신규 | 2_attempts/attempt{n} — `{fsm, reasons}` |

`SCHEMA_VERSION = "1"` 상수. 누적된 산출물 호환을 위해 schema 변경 시 bump 필요.

### 핵심 분리 — `2_fsm.json` vs `2_fsm_meta.json`

`baseline2/3` 은 stories/api/actors 개념이 없으므로 `2_fsm.json` 에 함께 두면 비교 공정성이 깨진다. FDD 메타는 별 파일 (`2_fsm_meta.json`) 로 분리해 5-Agent 비교 대상에서 제외한다.

```
2_fsm.json       ← states, events, initial, finals, transitions  (B1/B2/B3 동등 비교)
2_fsm_meta.json  ← stories, api, actors                          (FDD 전용 sidecar)
```

---

## 4. emit helper (`scripts/pipeline/emit.ts`)

4 개 함수 + 1 hash util.

| API | 책임 |
|---|---|
| `emitStage(input)` | stage 1~4 JSON 저장 + manifest 갱신 + prompt dedup |
| `emitFsmAttempt(input)` | saga attempt 파일만 저장 (manifest 미터치) |
| `emitFsmMeta(input)` | 2_fsm_meta 출력 (manifest 미터치) |
| `emitEvidence(input)` | 5_traceability.md 출력 + manifest `5_evidence` 추가 |
| `sha12(content)` | sha256 hex 앞 12자 — fsm_source_hash / prompt_hash 공통 |

### 주요 동작
- **Manifest 누적**: 매 호출마다 load → 변경 → 저장. `total_cost_usd` 는 stages 합으로 재계산 (drift 방지)
- **Prompt dedup**: `prompts/{sha12(prompt)}.txt` — 같은 시스템 프롬프트는 한 번만 저장
- **검증**: 저장 직전 `ManifestZ.parse(...)` — 누적 도중 스키마 깨지면 즉시 throw
- **Saga abort 처리**: `emitFsmAttempt` 는 manifest 를 안 건드림 → 재시도 수렴 실패 시 `manifest.stages["2_fsm"]` 가 비어있어 "stage 미완료" 가 정확히 표현됨

---

## 5. CLI dispatcher (`scripts/pipeline/cli.ts`)

슬래시 커맨드 → Bash 한 줄로 호출 가능한 JSON-stdin 디스패처. 7 액션.

```
emit-stage         stdin: EmitStageInput JSON (schema 는 stage 로 자동 매핑)
emit-fsm-attempt   stdin: { feature, attempt, fsm, reasons }
emit-fsm-meta      stdin: { feature, meta }
emit-evidence      stdin: { feature, fsm_source, fsm_source_hash, mode, markdown, command }
traceability       stdin: { feature } — stage 1-4 로드 → renderTraceability → emit-evidence
metrics            stdin: { feature } — 6 metrics vs B1 (password-reset baseline)
sha12-file <path>  argv: 파일 → sha256[:12]
```

각 액션은 결과 JSON 을 stdout 으로, 에러는 stderr + exit 1.

---

## 6. commands 통합 지점

각 커맨드의 마지막에 "Emit Pipeline Evidence" 절을 추가했다.

| 커맨드 | 추가 step | emit 액션 |
|---|---|---|
| `/fdd:plan:spec` | Step 8 | `emit-stage 1_analysis` + (saga 시) `emit-fsm-attempt` + `emit-stage 2_fsm` + `emit-fsm-meta` |
| `/fdd:gen:scenario` | Step 5 | `emit-stage 3_test_plan` (algorithmic, `llm` 필드 없음) |
| `/fdd:gen:be` | Step 6 | `emit-stage 4a_be_execution` (algorithmic) |
| `/fdd:gen:fe` | Step 7 | `emit-stage 4b_fe_execution` (algorithmic, FE+BE 한정) |
| `/fdd:eval:traceability` | (전체) | `traceability` 액션 — stage 1-4 → 5_traceability.md |
| `/fdd:eval:metrics` | (전체) | `metrics` 액션 — § 6 6 지표 vs B1 |

### 호출 패턴 (예)
```bash
echo '<payload-json>' | npx tsx scripts/pipeline/cli.ts emit-stage
npx tsx scripts/pipeline/cli.ts sha12-file specs/{feature}.machine.yaml
```

---

## 7. 흐름도

```mermaid
flowchart TD
  Spec[자연어 spec] --> PlanSpec["/fdd:plan:spec<br/>P · Parse<br/>R · Refine + Saga"]
  PlanSpec -->|emit-stage| A1[1_analysis.json]
  PlanSpec -->|emit-stage| A2[2_fsm.json]
  PlanSpec -->|emit-fsm-meta| A2m[2_fsm_meta.json]
  PlanSpec -.->|saga 재시도| A2a[2_attempts/attemptN.json]
  PlanSpec -->|append manifest| Manifest[(manifest.json)]

  A2 --> GenScenario["/fdd:gen:scenario<br/>I · Integrate<br/>(@xstate/test)"]
  GenScenario -->|emit-stage| A3[3_test_plan.json]
  GenScenario -->|append manifest| Manifest

  A3 --> GenBe["/fdd:gen:be<br/>S · Simulate (BE)"]
  A3 --> GenFe["/fdd:gen:fe<br/>S · Simulate (FE+BE only)"]
  GenBe -->|emit-stage| A4a[4a_be_execution.json]
  GenFe -->|emit-stage| A4b[4b_fe_execution.json]
  GenBe -->|append manifest| Manifest
  GenFe -->|append manifest| Manifest

  A1 --> EvalTrace["/fdd:eval:traceability<br/>M · Matrix"]
  A2 --> EvalTrace
  A3 --> EvalTrace
  A4a --> EvalTrace
  A4b --> EvalTrace
  Manifest --> EvalTrace
  EvalTrace --> A5[5_traceability.md]
  EvalTrace -->|append manifest| Manifest

  A1 --> EvalMetrics["/fdd:eval:metrics<br/>§6 6 지표 vs B1"]
  A2 --> EvalMetrics
  A3 --> EvalMetrics
  EvalMetrics --> MetricsOut[(stdout JSON<br/>+ optionally<br/>results/comparison.md)]
```

---

## 8. 검증 — 실제 LLM 데이터로 replay

`scripts/pipeline/replay_agent_run.ts` 가 기존 `results/agent_run_<ts>/` 산출물 (이전 Anthropic API 호출 결과) 을 그대로 `pipeline/{feature}/` 포맷으로 옮겨 동등성을 확인할 수 있다.

```bash
$ npx tsx scripts/pipeline/replay_agent_run.ts results/agent_run_2026-05-31T18-18-24-305Z password/reset
$ echo '{"feature":"password/reset"}' | npx tsx scripts/pipeline/cli.ts traceability
$ echo '{"feature":"password/reset"}' | npx tsx scripts/pipeline/cli.ts metrics
```

### 결과 (실제 데이터)
| 항목 | 값 |
|---|---|
| Requirements | 8 |
| Ambiguities | 11 (R1~R8 에서 LLM 이 자동 발견) |
| FSM | 7 states · 12 events · 15 transitions |
| Transition coverage | 100% |
| Path pass rate | 47% |
| Model completeness vs B1 | 1.00 |
| Transition omission | 0.70 |
| Ambiguity detection | 1.00 |
| Test coverage | 0.20 |
| Defect detection | 0.00 |
| Human correction effort | 0.55 |

생성된 `pipeline/password/reset/5_traceability.md` 는 원본 `results/agent_run_*/5_traceability.md` 와 cost 행 1줄을 제외하고 완전 동일 — replay 가 evidence 동등성을 보존함을 확인.

### 발견
지표 4 (test coverage) 와 5 (defect detection) 의 낮은 값은 LLM 이 생성한 event 이름 (`SUBMIT_TOKEN` + `TOKEN_VALID` 2단계 분리) 과 B1 의 canonical event (`SUBMIT_TOKEN_VALID` 단일) 의 불일치에서 온다. 즉 **모델이 transition 을 빠뜨리거나 event 를 혼동** 한다는 가설의 정량적 증거다.

---

## 9. 규약 (Constraints)

`scripts/pipeline/schema.ts` 가 SSOT. 모든 emit 호출은 zod 검증 통과 후 저장.

1. **`2_fsm.json` 에 FDD 메타 포함 금지** — stories/api/actors 는 `2_fsm_meta.json` sidecar 로 분리. 비교 공정성.
2. **Algorithmic stage 는 `llm` 필드 금지** — 3_test_plan / 4a / 4b / 5_evidence. 포함 시 비교 시점 모델 통계 오염.
3. **Saga abort 시 stage 미기록** — `emitFsmAttempt` 만 호출하고 `emitStage("2_fsm")` 는 하지 않음. manifest 에 비어있는 게 정확함.
4. **`pipeline/` 외부 파일을 직접 읽지 않음** (eval 커맨드) — stage 분리 원칙. 단, metrics 는 `evaluation/metrics.ts` 가 SUT 를 직접 실행 (5번 지표).
5. **emit 호출은 CLI 디스패처로만** — 직접 `writeFileSync` 금지. 호출 추적과 검증을 위해.
6. **`SCHEMA_VERSION` bump 필수** — schema.ts 변경 시.

---

## 10. 테스트

`scripts/pipeline/emit.test.ts` — 12 tests, `vitest run scripts/pipeline/emit.test.ts`.

| 묶음 | 검증 |
|---|---|
| `emitStage` | 초기화, 누적 + cost 재계산, prompt dedup, algorithmic null 필드, 스키마 violation throw |
| `emitFsmAttempt` | manifest 미터치, 잘못된 attempt 거부, saga abort 케이스 |
| `emitFsmMeta` | sidecar 출력, schema 위반 throw |
| `emitEvidence` | 5_traceability.md 출력 + 5_evidence stage 항목 |
| env override | `FDD_PIPELINE_ROOT` 호출 시점 반영 |

---

## 11. 미해결 / 향후

- **`/fdd:eval:metrics --append`** 자동화 — 현재는 stdout JSON 반환만. `results/comparison.md` 에 baseline4 행 자동 추가 필요.
- **다른 도메인 baseline** — `evaluation/metrics.ts` 는 `passwordResetMachine` 으로 하드코딩. 도메인 plug-in 위해 baseline 추상화 필요.
- **`emit-fsm-meta` manifest 표시** — 현재는 sidecar 라 manifest 에 흔적 없음. 검색 가능성을 위해 boolean flag 추가 고려.
- **cost 보존 replay** — `replay_agent_run.ts` 가 원본의 cost_usd 를 보존하지 않음. orchestrator 가 cost 를 stdout console 에만 출력하기 때문. cost JSON 별도 dump 필요.
- **CI 통합** — `npx tsc --noEmit` + `vitest run scripts/pipeline/` 을 PR 게이트에 추가.

---

## 부록 — 파일 인덱스

```
scripts/pipeline/
  schema.ts                    8 zod 스키마 + SCHEMA_VERSION
  emit.ts                      4 emit 함수 + sha12 + featureDir/pipelineRoot
  cli.ts                       7 액션 JSON-stdin 디스패처
  emit.test.ts                 12 vitest 케이스
  replay_agent_run.ts          agent_run → pipeline 포맷 변환

commands/
  plan/spec.md                 Step 8 — emit 1_analysis, 2_fsm, 2_fsm_meta, (saga) 2_attempts
  gen/scenario.md              Step 5 — emit 3_test_plan
  gen/be.md                    Step 6 — emit 4a_be_execution
  gen/fe.md                    Step 7 — emit 4b_fe_execution
  eval/traceability.md         /fdd:eval:traceability — traceability 액션 wrapper
  eval/metrics.md              /fdd:eval:metrics — metrics 액션 wrapper

CLAUDE.md §8                   PRISM Agent ↔ commands 대응 표 + 규약
```
