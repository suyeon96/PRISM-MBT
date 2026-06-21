# PRISM Paradigm — 한계와 발견

> 이 문서는 PRISM 의 자랑이 아니라 **한계를 정직하게 박제**하는 챕터다.
> 두 도메인 (password-reset, document-approval) 에 동일 paradigm 을 적용한 결과
> 드러난 구조적 약점을 evidence 와 함께 기록한다.

## 1. 두 도메인 결과 요약

`AGENT_FEATURE=<feature> npm run agent:demo` (Opus 4.7, single run).

| 도메인 | Spec→FSM | Test paths | Coverage | Pass rate | **Detection rate** |
|---|---|---|---|---|---|
| `password/reset` | 5 states · 7 events · 21 transitions | 21 | 100% | 48% (10/21) | **2/3 = 67%** ✅ |
| `document/approval` | 6 states · 9 events · 17 transitions | 19 | 88% | 68% (13/19) | **1/2 = 50%** ⚠ |

(Phase 9 적용 후 측정. 이전에는 password 도 19 path, document 0/2.)

두 도메인 모두 **transition coverage 88%↑** 인데 detection rate 차이 67% vs 50%.
이 격차가 paradigm 의 진단 지점이다.

## 2. 무엇이 풀렸는가 — `sutEventHints` 의 효과

리팩토링 전 (`prism/src/agents/refine.ts:33` 의 password-reset 어휘 하드코딩) 까지는 LLM 이
document-approval FSM 에 `REJECT` 누적, `TICK` 시간 진행 같은 SUT 어휘를 못 만들었다.
`DomainProfile.sutEventHints` 를 시스템 프롬프트에 주입하니 즉시 다음을 그려냄:

```text
underReview -- REJECT --> draft           (guard: rejectCount < 2)
underReview -- REJECT --> managerReview   (guard: rejectCount >= 2)
pendingPublish -- PUBLISH --> published   (guard: ticks <= publishDeadline)
pendingPublish -- PUBLISH --> draft       (guard: ticks > publishDeadline)
pendingPublish -- TICK --> draft          (guard: ticks >= publishDeadline)
```

즉 **누적 카운터와 시간 가드 자체는 LLM 이 정확히 모델링**한다. 어휘 정합은 풀렸다.

## 3. 그래도 0/2 인 이유 — 세 가지 구조적 한계

### L1 — Path generator 가 누적 임계 cover 안 함 — **[Phase 9 에서 해결]**

BUG-A1 trigger 는 `REQUEST_REVIEW → REJECT × 3 → REQUEST_REVIEW → REJECT × 3 ...` 누적.
`@xstate/graph` 의 `getShortestPaths + getSimplePaths` 는 각 transition 을 **최소 1회**
밟는 path 만 생성. guard 양쪽 boundary value 를 모두 cover 한다는 보장이 없다.

Phase 8 까지 마지막 run 의 17 paths 중 **REJECT 가 한 번이라도 등장하는 path 가 0개**였다.
→ BUG-A1 시그너처를 아무리 잘 짜도 **평가할 path 자체가 없는** 상태.

이건 paradigm 의 **I 단계 (Integrate)** 가 algorithmic 인 점에서 오는 한계 — *였다*.

**Phase 9 의 fix**: `prism/src/agents/integrate.ts` 에 *sibling-cycle boundary path
expansion* 을 추가. 각 transition T 의 guard 텍스트에서 정수 임계 N 을 정규식으로 추출,
T 의 자매 transition (같은 from + event) 의 target 으로 갔다가 T.from 으로 돌아오는
짧은 path 를 cycle 로 잡고, cycle 을 (N-1)회 / N회 돌린 두 boundary path 를 자동 생성.

자매 기반 cycle 의 의미: 자매 transition 의 event = T.event 자체이므로 cycle 안에서
T.event 가 발화 → 카운터를 의미적으로 누적시킨다고 가정. (v1 의 단순 BFS shortest cycle
은 의미 없는 self-loop `CREATE`/`EDIT` 을 잡아 fail.)

결과 (document/approval, 2026-06-21 run): `T16 = REQUEST_REVIEW → REJECT → REQUEST_REVIEW
→ REJECT → REQUEST_REVIEW`, expected `managerReview`, actual `inReview` → BUG-A1 hypothesize
발화 → **detection 0/2 → 1/2 = 50%**.

### L2 — FSM 의 시간 추상화 ≠ SUT 의 이벤트 시간

BUG-A2 trigger 는 `pendingPublish` 상태에서 deadline 경과 후 PUBLISH 시도. FSM 표현:

```
pendingPublish -- TICK --> draft (guard: ticks >= publishDeadline)
```

이건 "시간이 deadline 을 넘으면 자동 draft" 이다. 따라서 path generator 가 만드는 흐름은
`PUBLISH (정상)` 와 `TICK → ...` 둘 중 하나로 분기되며, **"deadline 이 지난 직후 PUBLISH"** 라는
boundary-cross sequence 가 FSM 어휘로 표현 불가능.

이걸 풀려면 `PUBLISH_AFTER_EXPIRY` 같은 abstract event 가 FSM 어휘에 들어가야 하는데,
LLM 은 spec 만 보고 그걸 만들 동기가 없다. **결함 trigger 의 사전 지식이 FSM 디자인에 새는
구조** 가 된다.

### L3 — 정책 임계의 추정 불일치

`document/approval` spec 의 R4 는 "여러 번 반려 시 escalation" 으로 임계치를 명시 안 함.
- LLM-FSM 추정: `rejectCount >= 2`
- 실제 SUT 정책: `>= 3`
- 실제 BUG 정책: `>= 99` (BUG-A1)

이 셋이 모두 다르다. 그래서 path generator 가 REJECT × 2 path 만 만들고 expected 를
managerReview 로 두면, **정상 SUT 도 실패**한다 (정책 차이로). 우리는 이걸
`hypothesizeDefect` 의 시그너처 완화로 흡수했지만, 본질은 **FSM 의 정책 모델이 SUT 의 정책과
정합되어야 한다**는 추가 요구사항.

## 4. Evidence 위치

| 산출물 | 경로 |
|---|---|
| password-reset run (B3 동작) | `experiments/results/agent_run_2026-06-16T06-47-58-479Z_password-reset/` |
| document-approval run (Phase 7 직후) | `experiments/results/agent_run_2026-06-16T06-48-54-684Z_document-approval/` |
| document-approval run (Phase 8-A 적용) | `experiments/results/agent_run_2026-06-16T07-31-17-459Z/` |
| document-approval replay (state alias 보강 후) | `experiments/results/traceability_replay.md` |

## 5. 회복 단계별 차도 (document/approval)

| 단계 | 변화 | Pass | Detection |
|:-:|---|:-:|:-:|
| Phase 4 (DomainProfile 분리만) | 어휘 미스매치 silent drop → 거짓 BUG-1/2 라벨 | 63% | **2/3 false positive** |
| Phase 7 (sutEventHints 주입) | LLM 이 REJECT 누적/TICK 시간 가드 정확히 모델링 | 69% | 0/2 (진짜 negative) |
| Phase 8-A (knownEvents + signature 완화) | TICK/CREATE/EDIT silent drop 해소, 시그너처가 path 만 있으면 대응 가능 | 65% | 0/2 |
| Phase 8-A + state alias | `publishPending` ↔ `pendingPublish` word-order 흡수 | 76% | 0/2 |
| **Phase 9 (sibling-cycle boundary)** | guard 의 정수 임계로 cumulative path 자동 생성 → BUG-A1 trigger 만들어짐 | **68%** | **1/2 = 50%** ✅ |

→ pass rate 는 단조 회복하는데 detection 만 0 으로 멈춤. 이게 §3 의 L1–L3 가 **단순 어휘
fix 로는 안 풀리는 본질적 한계** 라는 증거.

## 6. 어디까지가 paradigm 문제이고 어디부터가 도메인 문제인가

| 문제 | paradigm 책임 | 도메인 책임 |
|---|:-:|:-:|
| 어휘 정합 | sutEventHints 인터페이스 (해결됨) | hints 작성 |
| state 작명 변동 흡수 | canonical/base 의 alias matcher | per-domain alias |
| guard boundary path 생성 | **L1 — 미해결** | — |
| 시간 boundary-cross event 모델링 | **L2 — 미해결** | sutEventHints 강화로 일부 가능 |
| 정책 임계 정합 | hypothesizeDefect 시그너처 완화로 흡수 가능 | 시그너처 작성 |

→ **L1 은 Phase 9 에서 해결됨.** L2, L3 후속 작업 후보:

- ~~(B) `@xstate/graph` path 생성에 guard boundary 정책 추가~~ → **Phase 9 완료**
- (C) FSM 어휘에 boundary-cross abstract event (e.g. `*_AFTER_*`) 자동 도입 규칙 — L2 대응
- (D) Refine 단계에 SUT 의 reference policy 값(임계, TTL) 도 hints 로 주입 — L3 정합성 강화

## 7. 발표/논문에서의 활용

이 한계는 숨길 게 아니라 **paradigm 의 작동 범위(scope of validity)** 로 명시할 항목이다.

- "PRISM 은 단발 negative 와 어휘 정합형 결함은 잘 잡는다 (BUG-1, BUG-2 type)"
- "누적 임계 결함과 시간 boundary 결함은 path generator 와 abstract event 의 추가 설계가
  필요하다 (BUG-A1, BUG-A2 type)"
- "이는 PRISM 의 5단계 중 **I (Integrate) 단계가 algorithmic** 이기 때문에 발생하는 트레이드오프"

→ 첫 도메인에서 67%, 두 번째 도메인에서 0% 라는 격차 자체가, "paradigm 이 어떤 결함 타입에
유효한지" 를 정량적으로 구획해 보여주는 **연구 발견** 이다.
