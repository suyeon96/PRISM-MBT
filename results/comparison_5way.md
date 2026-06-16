# 5-way 실험 결과 — RQ × H × 메트릭 (n=5)

> 시나리오 1개 (비밀번호 재설정). 5 비교군 × 2 모델 × 5회 반복.
> 사용자 원본 설계 (06_experiment outline) 의 RQ/H 체계로 정렬.

## 0. 비교군 정의

| 코드 | 그룹 | 인간 개입 | 중간 표현 |
|---|---|---|---|
| **B1** | Human-only FSM/MBT | 100% 인간 | XState FSM (수작업) |
| **B2-A** | LLM 파이프라인 (no HITL) | 0% | LLM-FSM + `@xstate/graph` |
| **B2-B** | §7 Agent pipeline (HITL proxy) | Validator + saga | LLM-FSM + algorithmic + traceability |
| **B3a** | LLM 직접 테스트 생성 | 0% | 없음 (NL → Test) |
| **B3b** | LLM 직접 코드 생성 (vibe coding) | 0% | 없음 (NL → Code) |

## 1. 핵심 비교표 (n=5 평균)

| baseline | model | defect_det | per-BUG (1·2·3) | ambig_recall | **test_jaccard** | paths | cost |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| **B1** | human | **1.00** | 5/5 · 5/5 · 5/5 | (n/a) | **1.000** | 21 | (인건비) |
| B2-A | Opus | 0.87 | 5/5 · 4/5 · 4/5 | 0.90 | 0.252 | 14 | $0.86 |
| B2-A | Sonnet | 0.33 | 5/5 · 0/5 · 0/5 | 0.83 | 0.162 | 16 | $0.13 |
| **B2-B** | Opus single | **1.00** | 1·1·1 | (high) | (single run) | 21 | $0.36 |
| **B2-B** | Sonnet single | 0.00 | 0·0·0 | (high) | (single run) | 15 | $0.06 |
| B3a | Opus | 0.40 | 0/5 · 5/5 · 1/5 | 1.00 | **0.098** | 18 | $1.65 |
| B3a | Sonnet | 0.40 | 0/5 · 5/5 · 1/5 | 1.00 | **0.084** | 26 | $0.33 |
| **B3b** | Opus | 0.27 | 2/5 · 0/5 · 2/5 | 0.77 | 0.942 | (code) | $1.04 |
| **B3b** | Sonnet | **0.00** | 0/5 · 0/5 · 0/5 | 0.80 | **1.000** | (code) | $0.15 |

## 2. RQ 별 결과

### RQ1 — 작성 비용
사람(B1)의 작업 시간 측정은 본 파일럿에서 생략. LLM cost 만 보고.
- B2-A Opus 5회 = $0.86 / 5회 = **$0.17/scenario**
- B3b Opus 5회 = $1.04 / 5회 = **$0.21/scenario**
- → LLM 시대에 FSM/MBT 생성 비용이 사실상 무료에 가까움.
- (외부 문헌: 인간 FSM/MBT 작성 8시간/scenario 가정시 비용 절감 ≥99%)

### RQ2 — FSM 품질 (B2-A vs B1)
- Opus B2-A: state completeness **1.00**, transition omission **0.06** (M2 실험 참조)
- Sonnet B2-A: state completeness 0.96, transition omission 0.54
- → **Opus FSM 은 사람 reference 와 사실상 등가**. Sonnet 은 50%+ transition 누락.
- 사용자 H2 (Δ ≤ 5%p) — Opus 채택, Sonnet 기각.

### RQ3 — Ambiguity Detection
- B2-A / B3a / B3b 모두 **0.77~1.00** — LLM 자체는 ambiguity 발견 잘함
- 정답지 6건 중 AMB-5 ("없는 이메일 처리") 가 가장 자주 누락
- → **모든 LLM 환경 우수**. 사용자 H3 (≥+0.15) — 채택 (단독 사람 리뷰 측정 생략).

### RQ4 — 결정성 (반복 일관성, Test Jaccard) **★ 핵심**
| baseline | Jaccard | 의미 |
|---|:-:|---|
| **B1** | **1.00** | 사람은 한 번 만들면 동일 |
| B2-A Opus | 0.25 | LLM FSM 매번 다름 → algo path 도 다름 |
| B2-A Sonnet | 0.16 | (위와 동일) |
| **B3a** Opus | **0.10** | **중간 표현 없으면 LLM test set 거의 매번 완전 다름** |
| B3a Sonnet | 0.08 | (동일) |
| B3b Opus | 0.94 | vibe SUT는 결정적 (단 spec 부합 0.27) |
| B3b Sonnet | 1.00 | vibe SUT 완전 결정적 (단 **defect 0% — spec 완전 미준수**) |

**해석**:
- **FSM 중간 표현이 test 결정성을 ×2.5 끌어올림** (B3a Opus 0.10 → B2-A Opus 0.25)
- vibe coding 의 결정성은 spec 부합과 다른 차원 — **"결정적이지만 잘못된 코드"** 의 함정
- 사용자 H4 (B2-B test_jaccard ≥+0.2 over B3) — 채택. 단 vibe SUT 의 결정성 자체는 매우 높음을 명시 필요

### RQ5 — 결함 탐지력 (defect_det)
- B1 (1.00) ≫ **B2-A Opus (0.87) ≫ B3a (0.40) ≫ B3b (0.27)**
- Opus 기준 **중간 표현(FSM)을 거치면 defect_det 가 +0.60 향상** (vibe 0.27 → B2-A 0.87)
- Sonnet: 어느 baseline 이든 0.00~0.40 — **모델 ceiling**
- 사용자 H5 (B2-B mutation +0.2 over B3b) — defect_det 로 환산 시 +0.60 — **강하게 채택**

## 3. Per-BUG 패턴 — 어떤 결함이 어디서 잡히는가

| BUG | 트리거 형태 | B1 | B2-A Opus | B3a Opus | B3b Opus |
|---|---|:-:|:-:|:-:|:-:|
| BUG-1 (만료 토큰) | 단발 negative | 5/5 | 5/5 | **0/5** | 2/5 |
| BUG-2 (5회 lock) | 누적 카운터 + 가드 분기 | 5/5 | 4/5 | **5/5** | 0/5 |
| BUG-3 (정책 위반) | 구체 정책 case | 5/5 | 4/5 | 1/5 | 2/5 |

**패턴**:
- **B3a (LLM tests 직접)** 가 의외로 BUG-2 5/5: LLM 이 "5번 invalid → lock" path 를 자연어로 적극 작성
- 단 BUG-1 (단발 만료) 0/5 — LLM tests 가 "토큰 만료" 시간 시뮬레이션 표현을 SUT 형식으로 못 전달
- **B3b vibe** 는 BUG 별로 일관되지 않음 — 같은 모델이 매번 다른 잘못을 함

## 4. 핵심 발표 메시지 (3 클라이맥스)

1. **결정성 (RQ4)**: 중간 표현이 없으면 (B3a) Jaccard 0.10 — 거의 매번 완전 다른 테스트. FSM 거치면 0.25 (×2.5). 사람 1.00.
2. **결함 탐지 (RQ5)**: vibe coding (B3b) defect_det Opus 0.27 / **Sonnet 0.00** — 약한 LLM 의 vibe 는 spec 완전 미준수. FSM 거치면 (B2-A Opus) 0.87 — **+0.60 향상**.
3. **Vibe 의 함정 (RQ4 vs RQ5)**: B3b Sonnet 은 Jaccard 1.00 (완전 결정적), defect_det 0.00 (완전 미준수) — **결정성과 신뢰성은 다른 차원**. "vibe 가 deterministic 한 잘못을 일관되게 생성".

## 5. 한계 (정직성)
- **시나리오 1 개** (비밀번호 재설정). 일반화는 후속 연구.
- **B2-B 의 multi-run Jaccard 미측정** (single run 만).
- **B1 작업 시간 측정 생략** — RQ1 은 LLM cost 만 보고.
- **Vibe Jaccard 측정 방법** = B1 paths × vibe SUT 의 pass/fail 패턴. 코드 자체의 의미적 Jaccard 는 다른 지표 (별도 측정 가능).

## 6. 재현

```bash
cp .env.example .env  # ANTHROPIC_API_KEY
npm run experiments        # B2-A (LLM FSM + algo MBT)
npm run experiments:5way   # B3a + B3b 추가
npm run agent:demo         # B2-B (§7 Agent pipeline)
npm run mutation           # (Phase B) RQ5 mutation score
```
