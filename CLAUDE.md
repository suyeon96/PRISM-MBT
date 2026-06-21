# MBT Project — 프로젝트 헌법

## 1. 연구 목적 (한 줄)
자연어 요구사항과 코드 사이의 신뢰를, FSM/MBT 라는 검증 가능한 중간 모델을 통해 **측정 가능한 형태**로 만든다.

## 2. 실험 도메인
**비밀번호 재설정 (password reset)** 플로우. 보안 상태(토큰 만료, 잠금)가 있어 결함 주입 → 테스트 탐지 시연이 극적.

## 3. 디렉토리 규약

레포는 두 트리로 분리됨:

**`prism/`** — 도메인-agnostic OSS 코어 (Apache-2.0). 자기 도메인에 PRISM 을 붙이려는 외부 사용자가 보는 표면.
- `prism/src/agents/` — PRISM 5단계 (`parse.ts` · `refine.ts` · `integrate.ts` · `simulate.ts` · `matrix.ts`). orchestrator + replay + types.
- `prism/src/domain/` — `DomainProfile` interface + registry. 도메인별 어댑터 등록 지점.
- `prism/src/canonical/` — 도메인-agnostic 이름 매칭 (norm + Jaccard).
- `prism/src/llm/` — Anthropic SDK wrapper.
- `prism/src/pipeline/` — CLI + zod schema (`SCHEMA_VERSION` SSOT).
- `prism/examples/` · `prism/docs/` — 외부 사용자용 reference & onboarding.

**`experiments/`** — 본 프로젝트의 연구 산출물.
- `experiments/domains/{password-reset,document-approval}/` — 각 도메인의 `spec.md` + `sut.ts` (의도 결함 `// BUG-{id}:` 주입) + `profile.ts` (DomainProfile 구현).
- `experiments/baselines/{b1_human,b1_human_da,b2_llm_fsm,b3_llm_full,b3a_llm_tests,b3b_vibe}/` — 6개 baseline. b1 은 사람이 직접 쓴 ground-truth FSM + MBT.
- `experiments/evaluation/` — `defect_catalog_{pr,da}.ts`, `metrics.ts`, `consistency.ts`, `run_*.ts`, `vibe_runner.ts`.
- `experiments/pipeline/{feature}/` — PRISM stage 1-5 산출물 (각 step JSON + manifest).
- `experiments/results/` — comparison 표/CSV, fsm 다이어그램, agent run / repeated 측정 산출물.
- `experiments/commands/` — FDD 슬래시 커맨드.
- `experiments/docs/` — GOALS / PIPELINE / PRISM_GUIDE / paradigm-limits / paper 등.

## 4. 스택
- **Node 22 (LTS)** + **TypeScript 5**
- **XState v5** + **`@xstate/graph`** (path 생성, coverage 계산)
- **Vitest** (테스트 러너)
- **`@anthropic-ai/sdk`** (LLM 호출. `ANTHROPIC_API_KEY` 환경변수 필요)
- 모델: `claude-opus-4-7` (강), `claude-sonnet-4-6` (약). prompt caching 활성.

## 5. 코딩 규약
- 모든 LLM 입출력은 `experiments/pipeline/{feature}/` 또는 `experiments/results/raw/` 에 JSON으로 떨어뜨려 **재현 가능**하게 한다.
- 결정성이 필요한 곳은 LLM `temperature = 0`. ambiguity detection은 `temperature = 0.3` (대안 생성용).
- FSM은 항상 XState `createMachine` 으로 표현. 비교 시에는 `(상태 집합, 전이 집합)` 으로 normalize 후 set diff.
- 결함은 `// BUG-{id}:` 코멘트로 명시. `experiments/evaluation/defect_catalog_{pr,da}.ts` 에 ID/설명 등록 후 도메인 profile 의 `hypothesizeDefect()` 에 시그너처 추가.
- 도메인 종속 코드는 절대 `prism/src/` 에 두지 않는다 — 무조건 `experiments/domains/{feature}/profile.ts` 의 DomainProfile 로 흡수.

## 6. 실험 원칙
- Baseline2/3 의 LLM 호출은 **5회 반복**. 평균 + 표준편차 보고.
- 비교 시점 모델/온도/시스템 프롬프트는 `results/run_{timestamp}/manifest.json` 에 기록.
- 사람 개입 (B2/B3 fix) 은 "human correction effort = edited tokens / total tokens" 로 정량화.

## 7. 핵심 산출물
- `experiments/results/comparison.md` — B1/B2/B3 vs 6개 지표 비교표.
- `experiments/results/fsm_diagrams/` — 각 FSM mermaid 다이어그램.
- `experiments/results/traceability.md` — 요구사항 항목 → FSM 상태/전이 → 테스트 경로 → SUT 라인 매핑.
- `experiments/results/repeated_*/` — N-run 반복 측정 (`npm run agent:repeated`) 산출물.
- `experiments/docs/paper.md` — 연구 결과 종합 보고.
- `experiments/docs/paradigm-limits.md` — paradigm 의 작동 범위와 trajectory 박제.

## 8. PRISM Agent ↔ commands 대응 (paradigm plug-in)

**PRISM** 은 5단계 Agent paradigm 의 코드네임이다 — 자연어 spec 을 측정 가능한 evidence 로 분해(decompose)한다는 비유. 코드는 `prism/src/agents/` 에, production 진입점은 `experiments/commands/` 슬래시 커맨드에 있다. 두 진입점은 동일한 `experiments/pipeline/{feature}/` 산출물을 떨어뜨려 동일한 평가 파이프라인으로 비교 가능하다.

| 단계 | 명칭 | 코드 (prism/src/agents/) | commands 진입점 | pipeline 산출물 |
|:-:|---|---|---|---|
| **P** | **P**arse — 요구사항 분해 | `parse.ts` | `/fdd:plan:spec` (Step 3a clarify) | `1_analysis.json` (SpecAnalysisZ) |
| **R** | **R**efine — FSM 정련 + 검증 | `refine.ts` (saga 1회) | `/fdd:plan:spec` (Step 4a + Step 6a) | `2_fsm.json` (FSMCandidateZ) + `2_attempts/attempt{n}.json` |
| **I** | **I**ntegrate — MBT 경로 통합 (algorithmic) | `integrate.ts` | `/fdd:gen:scenario` (`@xstate/test`) | `3_test_plan.json` (TestPlanZ) |
| **S** | **S**imulate — SUT 실행 (DomainProfile 통해) | `simulate.ts` | `/fdd:gen:be` (Step 6) / `/fdd:gen:fe` (Step 7) | `4a_be_execution.json` / `4b_fe_execution.json` (ExecutionReportZ) |
| **M** | **M**atrix — Evidence 매트릭스 (DomainProfile 통해) | `matrix.ts` | `/fdd:eval:traceability` | `5_traceability.md` |

부속 sidecar:
- `2_fsm_meta.json` (FsmMetaZ — stories/api/actors) — FDD 전용, 5-Agent 비교 대상이 아님 (별 파일로 분리)
- `manifest.json` (ManifestZ) — stages 메타 누적 (ts/model/temperature/attempts/cost_usd/system_prompt_hash)
- `prompts/{sha12}.txt` — 시스템 프롬프트 dedup 저장

§6 의 6개 지표 비교는 `/fdd:eval:metrics` 가 담당 — `experiments/evaluation/metrics.ts` 의 B1 (passwordResetMachine) 과 비교. password-reset 외 도메인에서는 의미 없음.

규약:
- `2_fsm.json` 에 FDD 메타를 절대 포함하지 않는다 — 비교 공정성 (`2_fsm_meta.json` sidecar 분리)
- algorithmic stage (3, 4a, 4b, 5) 는 `llm` 필드를 포함하지 않는다 — model/temp/cost 통계 오염 방지
- `experiments/pipeline/` 의 schema 정의는 `prism/src/pipeline/schema.ts` 가 SSOT. 변경 시 `SCHEMA_VERSION` bump
- emit 호출은 `prism/src/pipeline/cli.ts` 의 stdin-JSON 디스패처로만 — 직접 파일 쓰기 금지
- simulate/matrix 는 `feature` 인자를 받아 DomainProfile 을 lookup 한다. 도메인별 어휘/카탈로그/시그너처는 `experiments/domains/{feature}/profile.ts` 한 곳에 격리.
