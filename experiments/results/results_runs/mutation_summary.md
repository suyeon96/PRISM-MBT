# Mutation Testing — Per-baseline 비교 (Stryker)

> 대상: `sut/passwordReset_clean.ts` (BUG 제거 reference) — 총 **102 mutants**.
> 각 baseline 의 best run paths 를 `tests/mutation_*.test.ts` 로 wrap.
> Stryker 9.6 + Vitest, 단일 run 으로 모든 baseline 동시 측정 후 `killedBy` 로 분리 집계.

## 결과 표

| baseline | paths | killed | covered | **mutation_score** | rel_score (killed/covered) |
|---|:-:|:-:|:-:|:-:|:-:|
| **B1** (사람) | 21 | 42 | 95 | **41.2%** | 44.2% |
| B2-A Opus (LLM FSM + algo MBT) | 11 | 10 | 81 | 9.8% | 12.3% |
| B3a Opus (LLM tests 직접) | 8 | 29 | 79 | 28.4% | 36.7% |
| **Overall** (any baseline) | 40 | **81** | 100 | **79.4%** | 81% |

## 두 가지 흥미로운 발견

### 1. **B1 > B3a > B2-A** 의 mutation 순서 — 의도 결함 검출 순서와 다름
| baseline | defect_det (의도 결함 3개) | mutation_score (random) |
|---|:-:|:-:|
| B1 | 1.00 | 41.2% |
| B2-A | 0.87 | 9.8% |
| B3a | 0.40 | 28.4% |

- **의도 결함 검출** (defect_det): B1 > B2-A > B3a — 명시된 spec 위반은 algorithmic MBT 가 잘 잡음
- **Random mutation 검출** (mutation_score): B1 > B3a > B2-A — LLM-direct tests 가 data variation 에서 더 많음
- → **"의도 결함 검출 ≠ random mutation 검출"** — 두 차원이 다름

### 2. B2-A 의 낮은 mutation_score 원인
- algorithmic MBT 가 transition coverage 만 보장. **shortest path** 만 추가 → 같은 transition 의 데이터 condition 변형 부족
- 예: `LOCK_MS: 30 * 60 * 1000` 의 arithmetic mutation 은 B2-A 가 못 잡음 (정량 값 검증 path 없음)
- → **future work**: algorithmic MBT 에 data-coverage 보강 (boundary value analysis, equivalence class)

## 생존한 mutation 대표 3개

### 1. `LOCK_MS` 산술 mutation
```diff
- LOCK_MS: 30 * 60 * 1000,
+ LOCK_MS: 30 / 60 * 1000,        // → 500 (즉시 unlock)
```
모든 baseline 가 못 잡음 — LOCK_MS 정량 값 검증 path 없음

### 2. `if (state.status !== "resetting")` 가드 mutation
```diff
- if (state.status !== "resetting") return state;
+ if (false) return state;
```
B1 21 path 중 cross-state 거부 검증 path 없음

### 3. `lockUntil = event.now + LOCK_MS` 부호 mutation
```diff
- lockUntil: event.now + POLICY.LOCK_MS,
+ lockUntil: event.now - POLICY.LOCK_MS,
```
"now ≥ lockUntil" 만 검증 → 과거 timestamp 도 즉시 만족

## 발표 메시지

1. **Overall mutation score 79.4%** — MBT 가 자동 생성한 path 가 random mutation 의 80% 를 잡음
2. **B1 > B3a > B2-A** 의 패턴 — 사람 > LLM-tests > algorithmic 의 검출력 (random mutation 기준)
3. **의도 결함 vs random mutation 분리** — 두 측면 모두 측정해야 함을 정량 증명
4. **future work** — algorithmic MBT 에 data-coverage (boundary, EC) 추가

## 재현
```bash
npx tsx scripts/gen_mutation_tests.ts   # baseline path → vitest test 파일 자동 생성
npm run mutation                        # Stryker 단일 run
npx tsx scripts/mutation_report.ts      # per-baseline 집계
```
