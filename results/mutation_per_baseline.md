# Per-baseline Mutation Score (Stryker)

> Mutated: `sut/passwordReset_clean.ts` — total **102 mutants**.
> Overall (any baseline): killed **81** = **79.4%**

## Per-baseline

| baseline | killed | covered | mutation_score (killed/total) | rel_score (killed/covered) |
|---|---|---|---|---|
| B1 | 42 | 95 | 41.2% | 44.2% |
| B2-A | 10 | 81 | 9.8% | 12.3% |
| B3a | 29 | 79 | 28.4% | 36.7% |

## 해석

- **mutation_score** = killed / total — 전체 mutant 중 잡은 비율 (낮을수록 미커버 부분 많음)
- **rel_score** = killed / covered — 자기가 cover 한 mutant 만 본 정밀 score (testpath 의 검출력)
- B1 > B2-A > B3a 의 순서면, **중간 표현 유무 / 사람-LLM 차이가 검출력에 미치는 영향** 직접 측정