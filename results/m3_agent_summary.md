# M3 결과 — Agent 화 (§7)

> **연구질문 3단계**: §5 의 7-step LLM-assisted MBT 파이프라인을 5개 Agent 로 분리했을 때 무엇이 좋아지는가?
> **답** (정직한 버전): **결함 탐지율 자체는 B3 Opus 가 이미 87%이라 추가 향상은 미미**하다. 그러나 (a) ambiguity 의 자동 정리·기록, (b) FSM 무결성에 대한 saga 복원, (c) 자동 traceability 매트릭스, (d) 다른 SE 3.0 Agent workflow 와 결합 가능한 검증 모듈로서의 가치가 명확하다.

## 1. Agent 구조

```
spec (NL)
  ▼
[Agent 1] RequirementAnalyzer  ──── LLM  $0.05~0.20
   → SpecAnalysis { requirements, ambiguities, resolved_assumptions }
  ▼
[Agent 2] FSMGenerator         ──── LLM  $0.05~0.10
   → FSMCandidate (JSON)
   ▼ Validator                 (reachability / event usage / type integrity)
     ├─ pass → 진행
     └─ fail → 재호출 with (previous + reasons)  ← saga compensation
  ▼
[Agent 3] MBTGenerator         ──── algorithmic (XState + `@xstate/graph`)
   → TestPlan
     · createMachine(LLM_FSM_config)
     · getShortestPaths + getSimplePaths        ← XState 표준
     · 누락된 transition 보강 path             ← BFS 보강
  ▼
[Agent 4] TestExecutor         ──── adapter on SUT, canonical alias 정렬
   → ExecutionReport { defects_detected }
  ▼
[Agent 5] EvidenceCollector
   → results/traceability.md
```

전체 zod 스키마 강제 + 각 Agent 입출력이 `results/agent_run_<ts>/{1..5}_*.json` 으로 dump.

## 2. 핵심 결과 — Opus / Sonnet 비교

### 2-1. Single run pipeline 결과 (model = Opus)

| 단계 | 수치 |
|---|---|
| Requirements 식별 | 8 |
| Ambiguities 자동 발굴 | 11 (정답지 6 + 추가 5) |
| FSM | 7 states / 8 events / 19 transitions |
| Test paths (XState + 보강) | 21 |
| Transition coverage | 100% |
| **Defect detection** | **3/3 (BUG-1, BUG-2, BUG-3)** |
| Pipeline cost | $0.36 |

### 2-2. Sonnet ablation

| 단계 | 수치 |
|---|---|
| FSM | 7 states / 12 events / 15 transitions |
| Test paths | 15 |
| Transition coverage | 100% |
| **Defect detection** | **0/3** (BUG-1조차 hypothesizer가 매핑 실패) |
| 원인 | (a) 인공적 중간 state `tokenSent → TOKEN_SENT_SUCCESS → tokenValidation`, (b) `PASSWORD_ACCEPTED` 같은 output event 를 input 으로 모델링 |

### 2-3. § 6 B3 와의 비교

| 환경 | Defect detection |
|---|:-:|
| B3 LLM B2-FSM + XState (Opus, n=5) | **0.87 평균** (5회 중 4회 3/3, 1회 1/3) |
| **§7 Agent pipeline (Opus, single)** | **3/3** |
| B3 LLM B2-FSM + XState (Sonnet, n=5) | 0.33 평균 (BUG-1 만) |
| §7 Agent pipeline (Sonnet, single) | 0/3 |

→ **정수치 향상은 noise 수준** (Opus 는 이미 B3 에서 87%). § 7 의 차별화는 **정성적 인프라 가치**.

## 3. § 7 의 4가지 가치 (정량 향상이 아닌 자리)

### (a) RequirementAnalyzer — ambiguity 자동 정리
- 정답지 6건 + 자동 발굴 5건 = 11건의 ambiguity 와 가정안을 **structured JSON** 으로 dump
- 발표 슬라이드: traceability.md §1 의 표 (AMB / Req / Kind / Question / Assumption)

### (b) FSM Validator + Saga Compensation
```bash
$ AGENT_SIMULATE_BAD_FSM=1 npm run agent:demo

├─ Agent 2: FSMGenerator
│  ⚠ injecting validation failure for saga demo
│  ❗ validation failed → triggering saga compensation
│     - state "orphan" is unreachable from initial
│  ✓ attempts=2 → 통과
```
- Validator: reachability / event usage / type integrity 검사
- saga: 이전 결과 + 실패 이유를 prompt 에 첨부해 재호출 (max 1회)
- "LLM stochasticity 를 Agent infra 가 흡수"

### (c) Evidence/Traceability 자동 매트릭스
- **요구사항 R<n> ↔ FSM 전이 ↔ 테스트 경로 ↔ SUT 결함** 4-단 traceability
- 발표 슬라이드 직결: `results/traceability.md`
- 사람이 한 줄도 수정 안 한 자동 산출물

### (d) Multi-agent 모듈로서의 plug-in 성
- 5개 Agent 가 zod 스키마로 분리 → 다른 SE 3.0 Agent workflow 와 chain 가능
- 예: 다른 코드 생성 Agent 가 만든 코드를 `agents/testExecutor.ts` 만 재사용해 검증
- SagaLLM / harness engineering 에서 검증 모듈로 plug-in

## 4. 한계 (발표 후반 슬라이드용)

- **모델 ceiling 효과**: Sonnet 은 어느 Agent layer 를 추가해도 FSM 의미 모델링 자체가 부족 → 결함 탐지 0~33% 한계.
- **Canonical alias 의 brittleness**: LLM 이 input/output event 를 잘못 구분하면 (e.g. `PASSWORD_ACCEPTED` 를 input 으로) alias 사전으로 정렬 불가능.
- **Algorithmic MBT 의 path-shape**: 가드 분기 (5회 누적 → lock) 가 LLM FSM 에 명시되어야 cover 됨. → 향후: guard semantics 분석 기반 k-step repetition.
- **Single-run 변동성**: LLM 이 매 run 마다 FSM 형태 다름. → 향후: ensemble FSM (n runs union).

## 5. 재현

```bash
# main demo (model 기본값 opus)
npm run agent:demo

# saga compensation 시연
AGENT_SIMULATE_BAD_FSM=1 npm run agent:demo

# sonnet ablation
AGENT_MODEL=claude-sonnet-4-6 npm run agent:demo

# 저장된 FSM 으로 LLM 호출 없이 재실행
npm run agent:replay
```

## 6. 산출물

- `results/agent_run_<ts>/` — 각 단계 JSON dump (5개 파일)
- `results/traceability.md` — 발표용 매트릭스 (main demo)
- `results/traceability_saga.md` — saga 시연 결과
- `results/traceability_replay.md` — 저장된 FSM 재계산
