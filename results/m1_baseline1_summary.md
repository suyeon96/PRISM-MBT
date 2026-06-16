# M1 결과 — Baseline1 (사람이 직접 작성한 FSM/MBT)

> **연구질문 1단계**: "FSM/MBT 가 자연어 요구사항과 코드 사이의 검증 가능한 중간 모델로서 적합한가?"
> **답**: 적합. 21개 자동 생성 경로 중 4개의 모델-SUT 불일치가 의도 주입된 결함 3개(BUG-1/2/3)를 **100% 탐지**.

## 1. 산출물

| 파일 | 역할 |
|---|---|
| `spec/password_reset.md` | 자연어 요구사항 (의도된 ambiguity 6건 포함) |
| `spec/ambiguity_keys.json` | ambiguity 정답지 (LLM 비공개) |
| `sut/passwordReset.ts` | 구현체 + 결함 3건 주입 |
| `evaluation/defect_catalog.ts` | 결함 ground-truth |
| `baseline1_human/machine.ts` | XState v5 reference FSM (5 상태, 10 transition) |
| `baseline1_human/adapter.ts` | 추상 FSM 이벤트 → 구체 SUT 이벤트 매핑 |
| `baseline1_human/paths.ts` | `@xstate/graph` 자동 path + 보조 path |
| `baseline1_human/model.test.ts` | Vitest 기반 MBT runner |
| `evaluation/defect_analysis.ts` | 결함-경로 매핑 분석기 |

## 2. FSM 통계

- 상태 수: **5** (`idle`, `requested`, `resetting`, `locked`, `done`)
- 전이 수: **10** (가드 분기 포함)
- 자동 생성 path: 16개 (`@xstate/graph` shortest + simple)
- 보조 path: 5개 (self-loop 성 — EXPIRED, PASSWORD_INVALID, LOCK_TIMEOUT, R8 refresh)
- **총 path: 21**

## 3. 결함 탐지 결과

| BUG | 요구사항 | 트리거 path | 모델 예상 | SUT 실제 | 탐지 |
|---|---|---|---|---|---|
| BUG-1 | R2 만료 | `REQUEST → SUBMIT_TOKEN_EXPIRED` | `idle` | `resetting` | ✅ |
| BUG-2 | R4 임계값 | `REQUEST → INVALID × 5` | `locked` | `requested` | ✅ |
| BUG-3 | R6 비번 정책 | `REQUEST → VALID → PASSWORD_INVALID` | `resetting` | `done` | ✅ |
| (BUG-2 cascade) | R4/R5 | `INVALID×5 → LOCK_TIMEOUT` | `idle` | `requested` | (재확인) |

**Defect detection rate: 3/3 = 100%**

## 4. 시사점 (발표용 메시지)

1. 자연어 요구사항을 **FSM 으로 명시화**하면, MBT 가 자동으로 covering test 를 생성한다.
2. 모델-구현 불일치(=mismatch path)는 결함을 **위치+성격**까지 가리킨다 (단순 "test failed" 가 아님).
3. 후속 연구질문: 이 FSM 을 **사람이 아닌 LLM 이 spec 으로부터 생성**하면 동일한 정확도를 유지하는가? → **M2 에서 Baseline2/3 로 측정**.

## 5. 재현

```bash
npm install
npm run test:b1       # MBT 실행 (BUG 가 있는 한 4개 fail — 의도된 동작)
npm run analyze:b1    # 결함-경로 매핑 표 출력
```
