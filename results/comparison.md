# M2 결과 — Baseline2/3 × 6 지표

> **실행**: 2026-05-31T18-22-53-075Z | **반복**: 5회 × 모델 | **총 LLM 비용**: ~$0.987

## 0. Baseline 정의 (정정됨)

- **B1** (사람 reference, M1 참조): 사람이 직접 작성한 FSM/MBT — ground truth.
- **B2**: **LLM 이 FSM 만 생성**. → "LLM 이 FSM 을 만드는 비용/품질" 평가.
- **B3**: **B2 의 FSM 을 `@xstate/graph` 로 자동 path 생성** + SUT 실행. → "자연어 → FSM → 자동테스트 → 코드 정합성" 측정. **LLM 호출은 B2 와 동일** (B3 추가 비용 0).
- **§7 Agent pipeline** (M3 참조): B3 위에 (a) FSM Validator + saga compensation, (b) RequirementAnalyzer 분리, (c) canonical alias 정렬, (d) Evidence/traceability 가 추가된 multi-agent infra.

## 1. 지표 정의

- **completeness**: |B*_states ∩ B1_states| / |B1_states| (↑)
- **trans_omission**: 1 − |T* ∩ T1| / |T1| (↓)
- **ambiguity_det**: LLM 이 정답지(6건) 중 잡아낸 비율 (↑)
- **paths**: B3 가 algorithmic 으로 자동 생성한 path 수
- **test_cov**: B3 의 path 가 B1 transitions 를 cover 한 비율 (↑) — B3 만
- **defect_det**: B3 가 SUT BUG 를 잡은 비율 (↑) — B3 만
- **human_correction**: B1 과의 normalized levenshtein (↓)

> LLM 자유 명명을 reference 이름으로 정렬하기 위해 `evaluation/canonical.ts` 의 alias 사전 + token-set Jaccard 매핑 사용.

## 2. 비교표 (평균 ± 표준편차, n=5)

| model | baseline | n_ok | completeness | trans_omission | ambiguity_det | paths | test_cov | defect_det | human_correction | cost_usd |
|---|---|---|---|---|---|---|---|---|---|---|
| claude-opus-4-7 | B2 | 5 | 1.00 ±0.00 | 0.06 ±0.13 | 0.90 ±0.09 | — | — | — | 0.28 ±0.06 | 0.1709 |
| claude-opus-4-7 | B3 | 5 | 1.00 ±0.00 | 0.06 ±0.13 | 0.90 ±0.09 | 14 | 1.00 ±0.00 | 0.87 ±0.30 | 0.28 ±0.06 | 0.0000 |
| claude-sonnet-4-6 | B2 | 5 | 0.96 ±0.09 | 0.54 ±0.05 | 0.83 ±0.00 | — | — | — | 0.51 ±0.04 | 0.0265 |
| claude-sonnet-4-6 | B3 | 5 | 0.96 ±0.09 | 0.54 ±0.05 | 0.83 ±0.00 | 16 | 1.00 ±0.00 | 0.33 ±0.00 | 0.51 ±0.04 | 0.0000 |

## 3. 결함 탐지 상세 (B3, 5회 중 탐지된 run 수)

| model | BUG-1 | BUG-2 | BUG-3 |
|---|---|---|---|
| claude-opus-4-7 | 5/5 | 4/5 | 4/5 |
| claude-sonnet-4-6 | 5/5 | 0/5 | 0/5 |


## 4. 발표용 메시지

1. **B2 (LLM 이 FSM 만)** — Opus 는 completeness 1.00, Sonnet 은 0.96 ± 0.09. → LLM 은 spec 의 *구조적 표현* 은 안정적으로 생성.
2. **B3 (LLM FSM + `@xstate/graph`)** — algorithmic 으로 transition coverage 1.00. 즉 **테스트 path 자동 생성 단계는 결정적**, **모든 변동은 LLM 의 FSM 품질에서 옴**.
3. **모델 강도 × defect detection** — Opus 평균 **0.87** (5회 중 4회 3/3 모두, 1회 BUG-1 만). Sonnet 은 일관되게 **0.33** (BUG-1 만). → "강한 LLM + 도구만으로 충분", "약한 LLM 은 FSM 자체에서 negative transition 누락".
4. **모델 한계** — Sonnet 이 잡지 못한 BUG-2, BUG-3 의 원인은 (a) Sonnet 이 만든 FSM 에 `SUBMIT_TOKEN_INVALID → locked` 가드 분기가 누락 (b) `SUBMIT_PASSWORD_INVALID` 류 transition 의 의미 모델링 부족 (input event ↔ output event 혼동).
5. **B3 → §7 Agent pipeline 의 가치** — 정량 지표(defect_det) 향상이 아니라, (a) RequirementAnalyzer 가 ambiguity 11+ 건을 자동 정리 (b) Validator + saga compensation 으로 LLM 출력 무결성 복원 (c) Evidence Agent 가 traceability 매트릭스 자동 생성 (d) 다른 SE 3.0 Agent workflow 와 plug-in 가능한 모듈로서의 가치.

## 5. 재현

```bash
cp .env.example .env  # ANTHROPIC_API_KEY
npm run experiments
```
