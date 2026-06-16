# MBT Project — 프로젝트 헌법

## 1. 연구 목적 (한 줄)
자연어 요구사항과 코드 사이의 신뢰를, FSM/MBT 라는 검증 가능한 중간 모델을 통해 **측정 가능한 형태**로 만든다.

## 2. 실험 도메인
**비밀번호 재설정 (password reset)** 플로우. 보안 상태(토큰 만료, 잠금)가 있어 결함 주입 → 테스트 탐지 시연이 극적.

## 3. 디렉토리 규약
- `spec/` — 자연어 요구사항 원본. 의도적으로 ambiguity 포함.
- `sut/` — System Under Test. 의도적 결함 주입 (`BUG:` 코멘트 표기).
- `baseline1_human/` — 사람이 직접 쓴 reference FSM + MBT 테스트. **ground truth** 역할.
- `baseline2_llm_fsm/` — LLM이 spec → FSM만 생성. 비교는 B1 FSM과.
- `baseline3_llm_full/` — LLM이 spec → FSM → test path → 코드까지. 비교는 B1 테스트/코드와.
- `agents/` — **PRISM** Agent 5 단계 (**P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix). 자세한 정의는 §8 참조.
- `evaluation/` — 6개 지표 자동 계산 스크립트.
- `results/` — Markdown 표 + CSV. 발표 슬라이드 직결.
- `pipeline/` — §5 7-step 실행 산출물 (각 step 입출력 JSON).

## 4. 스택
- **Node 22 (LTS)** + **TypeScript 5**
- **XState v5** + **`@xstate/graph`** (path 생성, coverage 계산)
- **Vitest** (테스트 러너)
- **`@anthropic-ai/sdk`** (LLM 호출. `ANTHROPIC_API_KEY` 환경변수 필요)
- 모델: `claude-opus-4-7` (강), `claude-sonnet-4-6` (약). prompt caching 활성.

## 5. 코딩 규약
- 모든 LLM 입출력은 `pipeline/` 또는 `results/raw/` 에 JSON으로 떨어뜨려 **재현 가능**하게 한다.
- 결정성이 필요한 곳은 LLM `temperature = 0`. ambiguity detection은 `temperature = 0.3` (대안 생성용).
- FSM은 항상 XState `createMachine` 으로 표현. 비교 시에는 `(상태 집합, 전이 집합)` 으로 normalize 후 set diff.
- 결함은 `// BUG-{id}:` 코멘트로 명시. evaluation/defect_catalog.ts에 ID/설명 등록.

## 6. 실험 원칙
- Baseline2/3 의 LLM 호출은 **5회 반복**. 평균 + 표준편차 보고.
- 비교 시점 모델/온도/시스템 프롬프트는 `results/run_{timestamp}/manifest.json` 에 기록.
- 사람 개입 (B2/B3 fix) 은 "human correction effort = edited tokens / total tokens" 로 정량화.

## 7. 발표용 산출물
- `results/comparison.md` — B1/B2/B3 vs 6개 지표 비교표.
- `results/fsm_diagrams/` — 각 FSM mermaid 다이어그램.
- `results/traceability.md` — 요구사항 항목 → FSM 상태/전이 → 테스트 경로 → SUT 라인 매핑.

## 8. PRISM Agent ↔ commands 대응 (paradigm plug-in)

**PRISM** 은 5단계 Agent paradigm 의 코드네임이다 — 자연어 spec 을 측정 가능한 evidence 로 분해(decompose)한다는 비유. 코드는 `agents/` 에, production 진입점은 `commands/` 슬래시 커맨드에 있다. 두 진입점은 동일한 `pipeline/{feature}/` 산출물을 떨어뜨려 동일한 평가 파이프라인으로 비교 가능하다.

| 단계 | 명칭 | 코드 (agents/) | commands 진입점 | pipeline 산출물 |
|:-:|---|---|---|---|
| **P** | **P**arse — 요구사항 분해 | `requirementAnalyzer.ts` | `/fdd:plan:spec` (Step 3a clarify) | `1_analysis.json` (SpecAnalysisZ) |
| **R** | **R**efine — FSM 정련 + 검증 | `fsmGenerator.ts` (saga 1회) | `/fdd:plan:spec` (Step 4a + Step 6a) | `2_fsm.json` (FSMCandidateZ) + `2_attempts/attempt{n}.json` |
| **I** | **I**ntegrate — MBT 경로 통합 (algorithmic) | `mbtGenerator.ts` | `/fdd:gen:scenario` (`@xstate/test`) | `3_test_plan.json` (TestPlanZ) |
| **S** | **S**imulate — SUT 실행 | `testExecutor.ts` | `/fdd:gen:be` (Step 6) / `/fdd:gen:fe` (Step 7) | `4a_be_execution.json` / `4b_fe_execution.json` (ExecutionReportZ) |
| **M** | **M**atrix — Evidence 매트릭스 | `evidenceCollector.ts` | `/fdd:eval:traceability` | `5_traceability.md` |

부속 sidecar:
- `2_fsm_meta.json` (FsmMetaZ — stories/api/actors) — FDD 전용, 5-Agent 비교 대상이 아님 (별 파일로 분리)
- `manifest.json` (ManifestZ) — stages 메타 누적 (ts/model/temperature/attempts/cost_usd/system_prompt_hash)
- `prompts/{sha12}.txt` — 시스템 프롬프트 dedup 저장

§6 의 6개 지표 비교는 `/fdd:eval:metrics` 가 담당 — `evaluation/metrics.ts` 의 B1 (passwordResetMachine) 과 비교. password-reset 외 도메인에서는 의미 없음.

규약:
- `2_fsm.json` 에 FDD 메타를 절대 포함하지 않는다 — 비교 공정성 (`2_fsm_meta.json` sidecar 분리)
- algorithmic stage (3, 4a, 4b, 5) 는 `llm` 필드를 포함하지 않는다 — model/temp/cost 통계 오염 방지
- `pipeline/` 의 schema 정의는 `scripts/pipeline/schema.ts` 가 SSOT. 변경 시 `SCHEMA_VERSION` bump
- emit 호출은 `scripts/pipeline/cli.ts` 의 stdin-JSON 디스패처로만 — 직접 파일 쓰기 금지
