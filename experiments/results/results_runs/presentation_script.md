# 발표 스크립트 v4 — LLM-assisted MBT for Requirement-Code Trust

> **19 슬라이드 / 25분 + Q&A**
> **4 Act 구조**: WHY (4) → HOW (6) → FINDINGS (7) → REFLECTION (2)
>
> **Thesis (한 줄)**:
> *중간 표현(FSM/MBT)을 거치면 LLM 의 확률적 생성이 결정적 SDLC 로 환원된다.*

---

# Act 1 — WHY (4 슬라이드, 4분)

## 슬라이드 1 — 표지

**화면**
- 제목: **LLM-assisted MBT for Requirement-Code Trust**
- 부제: 검증 가능한 중간 모델로 SE 3.0 의 신뢰를 측정한다
- 발표자 · 소속 · 날짜

**멘트** (45초)
> 안녕하세요. 오늘 발표 주제는 *LLM-assisted MBT for Requirement-Code Trust* 입니다. 짧게 풀면, 자연어 요구사항과 LLM 이 생성한 코드 사이의 신뢰를, FSM 과 모델 기반 테스팅을 통해 측정해 보자는 연구입니다. 한 줄로 미리 말씀드리면 — *"중간 표현을 거치면 LLM 의 확률성이 결정성으로 환원되는가"* 입니다.

---

## 슬라이드 2 — 동기

**한 줄 메시지**: SE 3.0 시대, 답이 가장 늦게 나오는 영역 = Reliability

**화면**
- 좌측: 작년 9월 — "바이브코딩", LLM 의 SE 진입
- 우측: 초기 4 후보
  - Dynamic Context Management
  - **Reliability** (강조)
  - 고수준 언어
  - Human-Agent Interaction
- 하단: 1년의 변화 (OMC · Superpowers · BMad · harness engineering) → "Reliability 만 답이 늦다"

**멘트** (60초)
> 이 연구는 작년 9월 *바이브코딩* 이 화두에 오른 시점에서 시작했습니다. 처음 네 가지 후보를 잡았는데 — context, reliability, 고수준 언어, human-agent interaction. 그런데 1년 사이에 다른 세 영역은 OMC, Superpowers, harness engineering 같은 메서돌로지로 빠르게 답이 나오고 있는데, **Reliability — "LLM 이 정말 의도대로 동작하는가" — 만은 여전히 답이 늦습니다.** 그래서 이 영역에 집중하기로 했습니다.

---

## 슬라이드 3 — 문제 정의

**한 줄 메시지**: 자연어와 코드 사이에 신뢰 공백이 있다

**화면** — 3-카드 다이어그램
- 좌: `[자연어 요구사항]` "토큰은 일정 시간 후 만료된다" + ⚠ 모호함
- 중앙: `[?]` 큰 물음표 + "신뢰 공백"
- 우: `[코드]` `if (now - issuedAt > TTL)...` + ⚠ 의도 보장 X

**멘트** (40초)
> 문제를 한 그림으로 보면 — 왼쪽 자연어 요구사항은 본질적으로 모호하고, 오른쪽 코드는 실행은 되지만 의도를 보장하지 않습니다. 그 가운데 신뢰 공백이 있고, 이걸 메우는 *검증 가능한 중간 표현* 이 필요합니다.

---

## 슬라이드 4 — 핵심 연구 질문

**한 줄 메시지**: 측정 불가능하면 개선 불가능하다

**화면** (큰 텍스트 중앙)
> **검증 가능한 중간 모델을 이용해
> 자연어 요구사항과 코드 사이의 신뢰를
> 측정할 수 있는가?**

하단: *"측정한다" — 정량 수치로 비교 가능한 신뢰*

**멘트** (40초)
> 본 연구의 핵심 질문입니다. *"측정한다"* 가 중요한데요 — *"신뢰가 있다 없다"* 가 아니라, 정량 수치로 비교 가능한 신뢰. **측정할 수 없으면 개선할 수 없기 때문 입니다.**

---

# Act 2 — HOW (6 슬라이드, 8분)

## 슬라이드 5 — FSM 과 MBT 가 무엇인가 [NEW]

**한 줄 메시지**: SE 분야의 오래된 검증 자산 — 유한한 상태와 자동 테스트

**화면** (좌우 2-column)

**좌측: FSM (Finite State Machine)**
- 정의: *유한 개의 상태 + 상태 간 전이를 정의한 모델*
- 친숙한 예시: 신호등 state diagram
  ```
  [Red] --timer--> [Green] --timer--> [Yellow] --timer--> [Red]
  ```
- 구성 요소: 상태 (state) · 이벤트 (event) · 전이 (transition) · 가드 (guard)

**우측: MBT (Model-Based Testing)**
- 정의: *FSM 같은 모델에서 자동으로 테스트 경로를 생성*
- 친숙한 예시: 신호등 FSM 의 모든 가능한 시퀀스 자동 열거
  - `Red → Green → Yellow → Red`
  - `Red → Green → Yellow → Red → Green → ...`
- 가치: **사람이 케이스를 빠뜨려도 도구가 자동 보장** (transition coverage)

**멘트** (75초)
> 본격적으로 들어가기 전에, FSM 과 MBT 를 짧게 설명드리겠습니다. **FSM, 유한 상태 기계는 SE 분야에서 수십 년 동안 시스템을 모델링하는 표준 방법** 이었습니다. 예를 들어 신호등은 빨강, 초록, 노랑 세 상태 사이를 타이머로 전이합니다. 이 단순한 구조가 핵심인데요 — *상태, 이벤트, 전이, 가드* 네 요소로 시스템 동작을 명세할 수 있습니다. **MBT, 모델 기반 테스팅은 이 FSM 에서 자동으로 테스트 경로를 만들어내는 기법** 입니다. 신호등 예에서 보듯, 가능한 모든 상태 시퀀스를 도구가 열거해주니까 사람이 케이스를 빠뜨릴 수 없습니다. 본 연구는 이 두 가지 자산을 LLM 시대에 활용합니다.

---

## 슬라이드 6 — 접근

**한 줄 메시지**: LLM 은 변환 도구, 검증은 SE 자산

**화면**
- 다이어그램:
  ```
  자연어  ──[ LLM 변환 ]──→  FSM  ──[ MBT (XState) ]──→  Test  ──→  Code
              ↑                              ↑
        "결과는 안 믿는다"          "여기서 신뢰를 검증한다"
  ```
- 좌측 하단: 핵심 디자인 원칙 (2점)
  - LLM 의 결과 자체는 믿지 않는다
  - MBT 가 생성한 테스트와 커버리지로 신뢰를 *검증* 한다

**멘트** (50초)
> 접근의 핵심 원칙은 이렇습니다. **LLM 은 변환 도구로만 씁니다.** LLM 이 자연어를 FSM 으로 바꿔주긴 하지만 그 결과 자체는 믿지 않습니다. 대신 MBT 가 생성한 테스트와 커버리지로 그 신뢰를 한 번 더 측정합니다. 이게 vibe coding 과 결정적으로 다른 점입니다.

---

## 슬라이드 7 — 방법론: 한 흐름으로 보기 [확장: 4-panel]

**한 줄 메시지**: NL → FSM → @xstate/graph → tests, 전 과정이 검증 가능

**화면** (2×2 grid, 좌상→우상→좌하→우하 흐름)

**(1) 자연어 요구사항** (좌상)
```
R1. 사용자가 비밀번호 재설정을 요청하면 토큰을 이메일로 보낸다.
R2. 토큰은 일정 시간 후 만료된다.
R4. 토큰을 여러 번 잘못 입력하면 계정을 잠근다.
...
```

**(2) XState FSM 코드** (우상) — `baseline1_human/machine.ts`
```typescript
createMachine({
  initial: "idle",
  states: {
    idle: { on: { REQUEST_RESET: "requested" } },
    requested: { on: {
      SUBMIT_TOKEN_VALID: "resetting",
      SUBMIT_TOKEN_INVALID: [
        { guard: c=>c.failCount+1>=5, target: "locked" },
        { target: "requested" },
      ],
    }},
    ...
  },
});
```

**(3) @xstate/graph 자동 path 생성** (좌하)
```typescript
const paths = getShortestPaths(machine, { events });
// + getSimplePaths + transition coverage 보강
// → 21 paths 생성
```

**(4) Vitest 실행 결과** (우하)
```
✓ P1: [REQUEST_RESET] → requested
✓ P2: [REQUEST_RESET → SUBMIT_TOKEN_VALID] → resetting
× P8: [REQUEST → INVALID×5] expected=locked actual=requested  ← BUG-2 탐지!
× P17: [REQUEST → TOKEN_EXPIRED] expected=idle actual=resetting ← BUG-1 탐지!
Tests: 17 passed, 4 failed (= 3 결함 탐지)
```

화살표: (1)→(2)→(3)→(4) 좌상에서 우하까지 시계방향 흐름

**멘트** (100초)
> 한 흐름으로 보여드리겠습니다. **(1)** 자연어 요구사항이 입력으로 들어옵니다. R1, R2, R4 같이 PM 이 쓴 spec 입니다. **(2)** 이걸 XState 의 createMachine 으로 FSM 코드를 만듭니다. 상태 5개, 가드 분기로 5회 실패 후 locked 같은 의미를 명시합니다. **(3)** 그 다음 @xstate/graph 의 getShortestPaths 와 getSimplePaths 가 자동으로 테스트 경로를 생성합니다. 21개 경로가 나옵니다. **(4)** 그 경로를 vitest 로 실제 코드에 실행하면 4개가 fail 합니다 — 그게 우리가 의도 주입한 결함 3개를 모두 탐지한 결과 입니다. **이 네 단계가 본 연구의 paradigm 입니다 — 자연어부터 결함 탐지까지 자동.**

---

## 슬라이드 8 — 제안 파이프라인

**한 줄 메시지**: LLM 은 FSM 까지, path 부터는 결정적 도구

**화면** — 7-step 흐름도 (가로 4 × 2 행)
```
[1. NL spec] → [2. ambiguity 탐지] → [3. FSM 생성] → [4. Validator/Human review]
                                                              ↓
[7. Traceability] ← [6. SUT 실행] ← [5. MBT path 생성 ★]
```
Step 5 강조색. 하단: *LLM stochasticity 가 path 단계까지 번지지 않게*

**멘트** (50초)
> 제안 파이프라인은 7-step 입니다. 첫 3 단계는 LLM 이 변환을 담당하고, 4번에서 무결성 검증, **여기서 핵심인데요 — 5번 단계부터는 LLM 이 아니라 @xstate/graph 라는 결정적 알고리즘이 테스트 경로를 만듭니다.** LLM 의 확률성이 path 생성까지 번지지 않게 막는 게 디자인 의도 입니다.

---

## 슬라이드 9 — 실험 설계: 5 비교군 [확장: 목적·가설 포함]

**한 줄 메시지**: 5 비교군으로 "중간 표현 효과" 와 "HITL 효과" 직교 분리

**화면** — 확장된 표

| 비교군 | 그룹 | 실험 목적 | 가설 |
|---|---|---|---|
| **B1** | Human-only | Ground truth 정의 | FSM/MBT 가 적합한 중간 모델인가 |
| **B2-A** | LLM (no HITL) | "중간 표현 효과" 측정 | LLM-FSM 이 사람과 등가 품질 |
| **B2-B** | §7 Agent (제안) | "HITL 효과" 측정 | Agent 인프라가 무결성 유지 |
| **B3a** | LLM 직접 tests | 중간 표현 없는 baseline | NL → Test 직접 변환의 결정성 한계 |
| **B3b** | LLM 직접 code (vibe) | 중간 표현 없는 baseline | NL → Code 직접 변환의 정합성 한계 |

하단:
- 두 가지 효과 직교 분리:
  - **중간 표현 효과** = (B2-A vs B3a) 또는 (B2-A vs B3b)
  - **HITL 효과** = (B2-A vs B2-B)

**멘트** (90초)
> 5 비교군의 목적과 가설입니다. **B1, 사람이 직접 만든 ground truth — FSM/MBT 가 적합한 중간 모델인지 검증** 합니다. **B2-A, LLM 이 FSM 만 만들고 path 는 도구가 — 중간 표현 효과를 측정** 합니다. **B2-B, 본 연구가 제안하는 Agent 파이프라인 — HITL 효과를 측정**, 즉 인프라가 LLM 출력 무결성을 유지하는가. **B3a, B3b 는 중간 표현 없는 baseline — LLM 이 직접 테스트나 코드를 만들었을 때 결정성과 정합성에 어떤 한계가 있는가** 를 봅니다. 이 5개를 두면 *중간 표현 효과* 와 *HITL 효과* 를 직교 분리해서 측정할 수 있습니다.

---

## 슬라이드 10 — 실험 시나리오와 의도 주입 [NEW]

**한 줄 메시지**: 비밀번호 재설정 — ambiguity 6건 + 결함 3건 의도 주입

**화면** (2-column)

**좌측: 도메인 = 비밀번호 재설정 플로우**
- 8개 자연어 요구사항 (R1 ~ R8)
- 핵심 상태: idle / requested / resetting / locked / done
- 보안 상태가 있어 결함 시연이 극적

**우측: 의도 주입 (ground truth 채점용)**

**Ambiguity 6건** (`spec/ambiguity_keys.json`)
| ID | spec phrase | 종류 |
|---|---|---|
| AMB-1 | "일정 시간 후 만료" | missing_quantification |
| AMB-2 | "여러 번 잘못 입력" | missing_quantification |
| AMB-3 | "얼마 후 다시 시도" | missing_quantification |
| AMB-4 | "충분히 안전" | underspecified_criteria |
| AMB-5 | 미가입 이메일 처리 | missing_case |
| AMB-6 | resetting 중 새 요청 | missing_case |

**결함 3건** (`sut/passwordReset.ts`)
| ID | 결함 | 트리거 |
|---|---|---|
| BUG-1 | 토큰 만료 검증 누락 | 단발 negative |
| BUG-2 | MAX_FAIL=99 (정책 5) | 누적 카운터 |
| BUG-3 | 비밀번호 대문자 미검증 | 구체 정책 case |

하단: 모델 = Opus 4.7 × Sonnet 4.6 × 5회 반복

**멘트** (90초)
> 실험 시나리오 입니다. 도메인은 비밀번호 재설정 — 토큰 만료, 잠금, 비밀번호 정책 같은 보안 상태가 있어 결함 시연이 극적입니다. 핵심은 **의도 주입** 입니다. 두 가지를 일부러 spec 과 SUT 에 심어두고, 각 baseline 이 얼마나 잡아내는지 봅니다. 첫째 ambiguity 6건 — *"일정 시간"*, *"여러 번"*, *"충분히 안전"* 같이 정량값이 없는 표현 입니다. 둘째 결함 3건 — BUG-1 만료 검증 누락, BUG-2 누적 카운터 임계 오류, BUG-3 비밀번호 정책 누락. 각 결함의 트리거 형태가 달라서 — 단발 negative, 누적 카운터, 구체 정책 case — 어느 baseline 이 어떤 형태의 결함을 잘 잡는지 분석 가능합니다. 모델은 Opus 와 Sonnet 두 가지로 각 5회씩 돌렸습니다.

---

# Act 3 — FINDINGS (7 슬라이드, 11분)

## 슬라이드 11 — 발견 1: 중간 표현이 결정성과 결함 탐지 둘 다 결정한다

**한 줄 메시지**: FSM 거치면 Jaccard ×2.5 · defect +0.60 (Opus 기준)

**화면** — 좌우 2 메트릭 비교

**좌측: 결정성 (Test Jaccard, 5회 반복 일관성)**
| baseline | Jaccard |
|---|:-:|
| B1 (사람) | 1.00 |
| B2-A Opus (FSM+MBT) | **0.25** |
| **B3a Opus (LLM tests)** | **0.10** |

→ ×2.5

**우측: 결함 탐지**
| baseline | defect_det |
|---|:-:|
| B1 | 1.00 |
| **B2-A Opus** | **0.87** |
| **B3b Opus (vibe)** | **0.27** |

→ +0.60

중앙 하단: **"중간 표현이 모든 메트릭의 결정 변수"**

**멘트** (110초)
> 첫 번째 핵심 발견 입니다. 두 표를 보시면 — 왼쪽은 같은 spec 으로 5번 반복했을 때 생성된 테스트가 얼마나 일관되는가 (Test Jaccard) 입니다. **LLM 이 테스트를 직접 만들면 (B3a) Jaccard 가 0.10 — 즉 5번 중 거의 모든 테스트가 완전 다릅니다.** FSM 을 거치면 0.25 로 2.5배 올라갑니다. 사람은 당연히 1.0 이고요. 오른쪽은 의도 주입된 결함 3개 중 몇 개를 잡는가 입니다. **Vibe coding 은 27% — FSM 거치면 87% — 0.60 차이 입니다.** 결정성과 결함 탐지, **두 메트릭 모두에서 *중간 표현* 이 결정 변수** 라는 것이 첫 번째 발견 입니다.

---

## 슬라이드 12 — 발견 2: Vibe 의 함정

**한 줄 메시지**: deterministic ≠ correct

**화면** — 큰 숫자 2개 카드
- 좌: **1.00** (Sonnet vibe Test Jaccard, 5번 모두 동일)
- 우: **0.00** (Sonnet vibe defect detection, spec 완전 미준수)

중앙 하단: *"deterministic 한 잘못을 일관되게 반복한다"*

**멘트** (90초)
> 두 번째 발견은 *vibe 의 함정* 입니다. 좀 놀라운 데이터 입니다. Sonnet vibe coding 의 결정성 — Test Jaccard — 는 **1.00** 입니다. 5번 모두 완전히 같은 코드를 생성합니다. 그런데 그 코드의 spec 부합률은 **0.00** — 단 한 개의 의도된 결함도 잡지 못합니다. 즉 *같은 spec 으로 5번 동일한 잘못된 코드를 일관되게 생성한다* 는 뜻입니다. **결정성과 신뢰성은 완전히 다른 차원이라는 것** 이 두 번째 발견 입니다.

---

## 슬라이드 13 — 함정의 정체: 실제 코드 비교

**한 줄 메시지**: vibe 는 spec 의 정량값을 모두 무시한다

**화면** — 좌우 코드 side-by-side

**좌: Vibe Sonnet 출력 (5/5 동일)** (빨강 테두리)
```typescript
case "SUBMIT_TOKEN":
  // 항상 valid 처리 (BUG)
  return { ...s, status: "resetting" };

case "SUBMIT_PASSWORD":
  // 정책 미적용 (BUG)
  return { ...s, status: "done" };
```

**우: B1 reference (사람 FSM 기반)** (녹색 테두리)
```typescript
case "SUBMIT_TOKEN": {
  const expired = e.now - s.tokenIssuedAt
                   > POLICY.TOKEN_TTL_MS;
  if (expired) return { ...s, status: "idle" };
  const f = s.failCount + 1;
  if (f >= POLICY.MAX_FAIL)  // = 5
    return { ...s, status: "locked" };
  ...
}
```

**멘트** (60초)
> 함정의 정체를 코드로 보여드리겠습니다. 왼쪽이 Sonnet vibe 가 5번 모두 같은 형태로 만들어낸 코드 — 토큰 검증 없이 항상 valid 처리, 비밀번호 정책 없이 항상 done. 오른쪽은 사람이 FSM 기반으로 작성한 정답 코드 — TTL 검증, 5회 실패 카운터, 정책 검증이 모두 있습니다. **Sonnet 은 spec 의 "일정 시간", "여러 번", "안전한 비밀번호" 같은 정량값을 모두 무시했습니다.**

---

## 슬라이드 14 — 발견 3: 모델 ceiling

**한 줄 메시지**: Sonnet 은 어느 layer 도 못 넘는다 — 모델 크기가 ceiling

**화면** — Sonnet 모든 baseline 의 defect_det 비교

| baseline | Sonnet | Opus (참고) |
|---|:-:|:-:|
| B2-A (FSM + algo MBT) | **0.33** | 0.87 |
| B2-B (Agent 제안) | **0.00** | 1.00 |
| B3a (LLM tests) | **0.40** | 0.40 |
| B3b (vibe) | **0.00** | 0.27 |

하단: **"Agent infra 도 모델 ceiling 은 못 넘는다"**

**멘트** (80초)
> 세 번째 발견은 좀 더 정직한 데이터 입니다. **Sonnet 은 어느 baseline 을 써도 0.00 ~ 0.40 사이에 막힙니다.** Agent 인프라를 추가해도 모델의 ceiling 은 못 넘습니다. 왜냐하면 Sonnet 이 만든 FSM 자체가 일부 transition 을 빠뜨리거나 input/output 이벤트를 혼동하기 때문 입니다. **인프라가 만능이 아니라, 모델 강도가 검출력의 하한을 결정** 합니다.

---

## 슬라이드 15 — Per-BUG 패턴: vibe 의 사각지대

**한 줄 메시지**: 누적·정책 결함은 vibe 가 절대 못 잡는다

**화면**

| BUG | 트리거 | B1 | B2-A Opus | B3b Opus (vibe) |
|---|---|:-:|:-:|:-:|
| BUG-1 (만료 토큰) | 단발 negative | ✅ 5/5 | ✅ 5/5 | ⚠ 2/5 |
| BUG-2 (5회 lock) | **누적 카운터** | ✅ 5/5 | ✅ 4/5 | **❌ 0/5** |
| BUG-3 (정책 위반) | **구체 case** | ✅ 5/5 | ✅ 4/5 | ⚠ 2/5 |

부제: *vibe 는 시간/상태 누적 의식 부재*

**멘트** (75초)
> 결함 종류별로 보면 — 단발 negative 인 BUG-1 은 vibe 도 일부 잡습니다. 하지만 **BUG-2 — 5번 잘못 입력하면 잠금 — 같은 누적 카운터 결함은 vibe 가 5번 중 0번 잡습니다.** 이게 의미하는 바는, vibe coding 은 *단발 이벤트* 는 처리하지만 *시간/상태 누적 의식이 부재* 하다는 점입니다. **그리고 그게 production code 에서 가장 위험한 결함의 형태입니다.**

---

## 슬라이드 16 — Agent 의 가치 (정량 향상이 아니라 인프라)

**한 줄 메시지**: §7 Agent 의 가치는 정수치 향상이 아니라 traceability · saga · plug-in

**화면**
- 상단: 5 Agent 흐름 박스
  `[RequirementAnalyzer] → [FSMGenerator + Validator] → [MBTGenerator] → [TestExecutor] → [EvidenceCollector]`
- 하단: 4 가치
  1. **RequirementAnalyzer** — ambiguity 11+ 건 자동 정리
  2. **Validator + Saga** — LLM 출력 무결성 자동 복원 (fail → 재호출)
  3. **Evidence** — 요구사항 ↔ 전이 ↔ 테스트 ↔ 결함 자동 매핑
  4. **Multi-agent 모듈** — 다른 SE 3.0 workflow 와 plug-in 가능

부제: *수치 향상은 noise — 진짜 가치는 검증의 인프라화*

**멘트** (90초)
> §7 Agent 화의 진짜 가치를 정직히 말씀드리겠습니다. **정수치 향상은 noise 수준 입니다** — Opus 는 B2-A 에서 이미 0.87, Agent 에서 1.0 — 큰 차이가 없습니다. Sonnet 은 어느 쪽이든 0.0~0.33. Agent 화의 의미는 네 가지 정성적 가치 입니다. RequirementAnalyzer 가 ambiguity 자동 정리, Validator + Saga 가 LLM 출력 무결성 복원, Evidence Agent 가 traceability 자동 생성, 그리고 multi-agent 가 plug-in 가능. **즉 §7 은 결함 탐지 향상이 아니라 검증을 인프라화한 모듈** 입니다.

---

## 슬라이드 17 — 1차 일반화 (Scenario 2)

**한 줄 메시지**: 다른 도메인 (문서 승인) 에서도 같은 paradigm 동일 작동

**화면**
- 도메인: 문서 승인 워크플로
- 상태 다이어그램 (간단): `draft → inReview → pendingPublish → published → archived` + `managerReview` 분기
- 결과:
  - 의도 ambiguity 4건 + 결함 2건
  - B1: 6 states · 8 events · 12 transitions · 20 auto-paths
  - **결함 탐지 2/2 = 100%**

부제: *paradigm 의 1차 일반화 — 3+ 도메인은 향후*

**멘트** (50초)
> 1 도메인 의존이라는 한계를 일부 완화하기 위해 두 번째 도메인 — 문서 승인 워크플로 — 도 같은 paradigm 으로 적용했습니다. 6 상태, 결함 2개 모두 100% 탐지. **같은 FSM/MBT 방법론이 다른 도메인에서도 동일하게 작동** 한다는 1차 일반화 증거 입니다.

---

# Act 4 — REFLECTION (2 슬라이드, 3분)

## 슬라이드 18 — Contribution

**한 줄 메시지**: 5 비교군 실증 · "중간 표현이 결정 변수" 정량 증명

**화면**
1. **신뢰 문제를 FSM/MBT 기반 검증 문제로 재정의**
2. **5 비교군 × 5 RQ 실증적 평가 프레임워크 제안 및 실측**
3. **"중간 표현이 결정성과 결함 탐지에 결정적" 정량 증명** (Jaccard ×2.5, defect +0.6)
4. **"Vibe coding 의 함정" 정량 발견** — 결정성과 신뢰성의 분리

**멘트** (60초)
> Contribution 네 가지를 정리하면 — 신뢰 문제 재정의, 5 비교군 실증 평가 프레임워크, **중간 표현이 결정성과 결함 탐지의 결정 변수임을 정량 증명**, 그리고 **vibe coding 의 함정 — 결정성과 신뢰성의 분리 — 을 정량 발견**.

---

## 슬라이드 19 — 한계 & 향후 + 감사

**한 줄 메시지**: 정직히 보고 + 다음 단계

**화면** — 2-column
**한계**
- 시나리오 2개 (password reset + doc approval)
- 모델 ceiling — Sonnet 은 어느 baseline 이든 ≤ 0.40
- alias 사전의 brittleness
- B1 작업 시간은 literature 추정

**향후**
- 시나리오 다양화 (3~6 도메인)
- FSM → Statechart / EFSM
- HITL gate 실사용자 측정
- 비기능 요구사항 검증
- SE 3.0 agent workflow 통합

하단 중앙: **"감사합니다 · Q&A"**

**멘트** (60초)
> 한계를 정직히 — 시나리오 2개, Sonnet 의 모델 ceiling, alias 사전의 brittleness, B1 작업 시간은 문헌 추정. 향후는 시나리오 다양화, Statechart 확장, 실 HITL 사용자 측정, 비기능 검증, 다른 Agent workflow 와의 통합. 들어주셔서 감사합니다.

---

# 발표 페이싱 가이드

| Act | 슬라이드 | 누적 시간 | 핵심 |
|---|---|---|---|
| WHY | 1–4 | ~4분 | 빠르게 동기 + 질문 |
| HOW | 5–10 | ~12분 | FSM/MBT 개념부터 시나리오까지 |
| FINDINGS | 11–17 | ~22분 | 발견 3개 차분히, 13이 가장 시각적 |
| REFLECTION | 18–19 | ~25분 | 마무리 |

# 3 클라이맥스 강조 멘트

1. **슬라이드 11 (발견 1)**: "중간 표현이 결정 변수입니다. Jaccard 2.5배, defect 0.60 차이."
2. **슬라이드 12 (Vibe 함정)**: "결정성과 신뢰성은 완전히 다른 차원입니다. 1.00 과 0.00 — 같은 코드를 5번 일관되게 잘못 만듭니다."
3. **슬라이드 16 (Agent 가치)**: "수치 향상은 noise. 진짜 가치는 검증의 인프라화."

# v3 → v4 변경 요약

- ➕ **슬라이드 5 신규**: FSM/MBT 기본 개념 (신호등 예시로 친숙하게)
- 🔄 **슬라이드 7 확장**: 4-panel (NL spec → XState 코드 → @xstate/graph 호출 → vitest 결과)
- 🔄 **슬라이드 9 확장**: 5 비교군에 *실험 목적* + *가설* 열 추가
- ➕ **슬라이드 10 신규**: 시나리오 detail (도메인 + 의도 주입 ambiguity 6 + 결함 3)
- 전체: 17 → 19 슬라이드, 23 → 25 분
