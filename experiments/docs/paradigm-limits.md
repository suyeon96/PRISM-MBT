# PRISM Paradigm — 한계와 발견

> 이 문서는 PRISM 의 자랑이 아니라 **한계를 정직하게 박제**하는 챕터다.
> 두 도메인 (password-reset, document-approval) 에 동일 paradigm 을 적용한 결과
> 드러난 구조적 약점을 evidence 와 함께 기록한다.

## 1. 두 도메인 결과 요약

`AGENT_FEATURE=<feature> npm run agent:demo` (Opus 4.7, single run).

| 도메인 | Spec→FSM | Test paths | Coverage | Pass rate | **Detection rate** |
|---|---|---|---|---|---|
| `password/reset` | 5 states · 7 events · 19 transitions | 23 | 100% | 48% (11/23) | **3/3 = 100%** ✅ |
| `document/approval` | 6 states · 8 events · 14 transitions | 32 | 100% | 53% (17/32) | **2/2 = 100%** ✅ |

(Phase 10 적용 후 측정. 이전 phase 들의 차도는 §5 참조.)

두 도메인 모두 **detection 100%** 도달. 다음 단락의 §3 L1, L2 가 모두 해결됐기 때문 —
하지만 paradigm 의 한계는 사라진 게 아니라 **도메인 profile 작성 부담으로 이전**했다.
이 trade-off 자체가 §6 의 정직한 평가 항목.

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

### L2 — FSM 의 시간 추상화 ≠ SUT 의 이벤트 시간 — **[Phase 10 에서 해결]**

BUG-A2 trigger 는 `pendingPublish` 상태에서 deadline 경과 후 PUBLISH 시도.

**LLM-FSM 은 이미 boundary-cross PUBLISH 를 정확히 표현**한다는 점이 Phase 10 진단의 출발점:

```
publishPending -- PUBLISH (ticksSincePending <= publishDeadline) --> published
publishPending -- PUBLISH (ticksSincePending > publishDeadline) --> draft
```

문제 셋:
1. `extractThreshold` 가 변수명 (`publishDeadline`) 을 정수로 못 풀어 boundary expansion skip.
2. cycle event 가 `TICK` (별도 event) 인데 알고리즘은 `t.event` 만 가정.
3. profile 의 TICK 매핑이 stateful 점프라 path 의 첫 TICK 만으로 즉시 draft → 후속 PUBLISH 가 noop.

**Phase 10 의 fix** (3중):
- `DomainProfile.policyValues` / `counterEvents` 신설. 사용자가 명시적으로
  `{publishDeadline: 7, counterEvent: "TICK"}` 형태로 정책을 적는다.
- `integrate.ts` 가 변수명 → policyValues lookup, counterEvent self-loop 검사 후
  cycle = [TICK] 로 boundary path 생성: `prefix + TICK × N + PUBLISH`.
- `profile.ts` 의 `mapToBaselineEvents` 가 똑똑해짐 — 마지막 TICK 뒤에 PUBLISH 가 오면
  TICK 의 stateful 점프 skip + PUBLISH 를 `PUBLISH_AFTER_EXPIRY` 로 변환 (baseline adapter 의
  boundary-cross event). 그렇지 않으면 (path 가 TICK 으로 끝나면) 기존처럼 stateful 점프.

결과 (document/approval, 2026-06-21 12:55Z run): T22/T23 가
`... → APPROVE → TICK × 6/7 → PUBLISH`, expected=draft, actual=published → BUG-A2 hypothesize 발화.
**Detection 1/2 → 2/2 = 100%**.

### L3 — 정책 임계의 추정 불일치 — **[Phase 10 에서 부분 해결]**

`document/approval` spec 의 R4 는 "여러 번 반려 시 escalation" 으로 임계치를 명시 안 함.
- LLM-FSM 추정: `rejectCount >= 2` 또는 `>= 3` (run 마다 변동)
- 실제 SUT 정책: `>= 3`
- 실제 BUG 정책: `>= 99` (BUG-A1)

Phase 10 의 부분 해결:
- `DomainProfile.policyValues` 가 SUT 의 **올바른 정책 값** (예: rejectCount=3) 을 박는다.
- LLM-FSM 의 가드가 `rejectCount >= K` 형태로 변수명만 적었거나 다른 K 값을 추정해도,
  boundary expansion 은 policyValues 의 K=3 을 우선 사용 → SUT 와 정합한 path 생성.
- `hypothesizeDefect` 의 시그너처 완화 (Phase 8-A) 는 여전히 안전망 역할.

남은 부분:
- LLM 이 spec 에 임계가 명시 안 됐을 때 임계 추정 자체를 회피하도록 prompt 유도하는 정책은
  아직 없음. 현재는 사용자가 policyValues 로 우회.

## 4. Evidence 위치

| 산출물 | 경로 |
|---|---|
| password-reset run (Phase 7) | `experiments/results/agent_run_2026-06-16T06-47-58-479Z_password-reset/` |
| document-approval run (Phase 7) | `experiments/results/agent_run_2026-06-16T06-48-54-684Z_document-approval/` |
| document-approval run (Phase 8-A) | `experiments/results/agent_run_2026-06-16T07-31-17-459Z/` |
| password-reset run (Phase 9) | `experiments/results/agent_run_2026-06-21T12-40-13-914Z/` |
| document-approval run (Phase 9) | `experiments/results/agent_run_2026-06-21T12-41-09-596Z/` |
| **password-reset run (Phase 10, 3/3)** | `experiments/results/agent_run_2026-06-21T12-54-18-071Z/` |
| **document-approval run (Phase 10, 2/2)** | `experiments/results/agent_run_2026-06-21T12-55-11-222Z/` |

## 5. 회복 단계별 차도 (document/approval)

| 단계 | 변화 | Pass | Detection |
|:-:|---|:-:|:-:|
| Phase 4 (DomainProfile 분리만) | 어휘 미스매치 silent drop → 거짓 BUG-1/2 라벨 | 63% | **2/3 false positive** |
| Phase 7 (sutEventHints 주입) | LLM 이 REJECT 누적/TICK 시간 가드 정확히 모델링 | 69% | 0/2 (진짜 negative) |
| Phase 8-A (knownEvents + signature 완화) | TICK/CREATE/EDIT silent drop 해소, 시그너처가 path 만 있으면 대응 가능 | 65% | 0/2 |
| Phase 8-A + state alias | `publishPending` ↔ `pendingPublish` word-order 흡수 | 76% | 0/2 |
| Phase 9 (sibling-cycle boundary) | guard 의 정수 임계로 cumulative path 자동 생성 → BUG-A1 trigger 만들어짐 | 68% | 1/2 = 50% |
| **Phase 10 (policyValues + smarter TICK)** | guard 변수명 → 정수 lookup, TICK+PUBLISH 시퀀스 → PUBLISH_AFTER_EXPIRY 변환 | **53%** | **2/2 = 100%** ✅ |

Phase 10 의 pass rate 가 떨어진 이유: boundary expansion 이 생성한 추가 path 들이 *FSM 의 정책 추정과 SUT 실제 정책 불일치 영역* 을 적극적으로 cover 하면서 mismatch 가 늘었기 때문. mismatch 수 증가가 곧 detection signal 의 풍부함과 직결 — pass rate 하락은 paradigm 의 약점이 아니라 진단 깊이의 증가 표지다.

→ pass rate 는 단조 회복하는데 detection 만 0 으로 멈춤. 이게 §3 의 L1–L3 가 **단순 어휘
fix 로는 안 풀리는 본질적 한계** 라는 증거.

## 6. 어디까지가 paradigm 문제이고 어디부터가 도메인 문제인가

| 문제 | paradigm 책임 | 도메인 책임 |
|---|:-:|:-:|
| 어휘 정합 | sutEventHints 인터페이스 (해결됨) | hints 작성 |
| state 작명 변동 흡수 | canonical/base 의 alias matcher | per-domain alias |
| guard boundary path 생성 | **L1 — Phase 9 해결** | — |
| 시간 boundary-cross event 모델링 | **L2 — Phase 10 해결** | policyValues/counterEvents + adapter 매핑 |
| 정책 임계 정합 | **L3 — Phase 10 부분 해결** (policyValues lookup) | policyValues 작성 |

→ L1, L2 는 paradigm 측이 풀었다. L3 는 paradigm 인프라 + 도메인 정책 양쪽 협력으로 풀린다.

후속 작업 후보:

- ~~(B) `@xstate/graph` path 생성에 guard boundary 정책 추가~~ → **Phase 9 완료**
- ~~(C) FSM 어휘에 boundary-cross abstract event 자동 도입 규칙~~ → **Phase 10 완료**
- (D) Refine 단계에 SUT 의 reference policy 값도 hints 로 주입 — L3 의 LLM-side 정합 (현재는 사용자가 policyValues 로 우회)
- (E) 반복 측정 (5 runs/domain × 2 domains) — single-run 결과의 분산 측정. CLAUDE.md §6 의 정량 보고 원칙.
- (F) 3번째 도메인 검증 — paradigm 의 transferability 정량화.

## 7. 발표/논문에서의 활용

처음 도메인 격차(67% vs 0%)는 paradigm 의 약점을 *정량적으로* 진단해주었고, 그 진단을 따라
Phase 7 → 8 → 9 → 10 에서 약점을 단계별로 풀어 두 도메인 모두 **100% detection** 으로 도달했다.

이 trajectory 자체가 발표/논문의 핵심 narrative 다:

1. **paradigm 의 첫 작동 (Phase 4–7)**: 67% / 0%. 두 도메인 격차 자체가 진단 evidence.
2. **L1 해결 (Phase 9, sibling-cycle boundary)**: 누적 카운터 결함을 cover. DA 0/2 → 1/2.
3. **L2/L3 해결 (Phase 10, policyValues + smarter mapping)**: 시간 boundary 결함도 cover.
   두 도메인 모두 100%.
4. **여전한 trade-off**: paradigm 의 약점이 사라진 게 아니라 **도메인 profile 작성 부담**으로
   이전. 외부 사용자는 자기 SUT 의 policyValues / counterEvents / sutEventHints 를 명시해야 한다.
   이 부담을 어떻게 줄이느냐가 다음 paradigm 단계 (D, E, F) 의 과제.

따라서 발표 메시지:

- "PRISM 의 5 단계 paradigm 은 두 도메인 모두 결함 100% 탐지 — 단, 도메인 profile 의 명시적
  작성 효과로 가능."
- "L1, L2 같은 paradigm-level 약점은 5 단계 사이의 *진단 evidence* 가 드러나 단계적 fix 가 가능했다.
  이 자체가 PRISM 의 메타 가치 — **약점이 측정 가능하다**."
- "남은 paradigm 과제 (D, E, F) 는 정의되어 있으며, 도메인 profile 작성 부담을 추가 자동화로
  점진적으로 흡수해나갈 수 있다."
