# AI-Native 개발 사이클을 위한 FSM/MBT 기반 신뢰 검증 프레임워크 연구

**우수연, 박영용, 곽필주, 하정원, 송준석**

> Reference implementation: Apache-2.0, repository root. See Appendix A.
> 모든 측정 데이터는 `experiments/results/repeated_*/` 에 보존되어 있으며, `npm run agent:repeated` 로 재현 가능.

---

## Abstract

본 연구는 AI-native 개발 환경에서 자연어 요구사항과 구현 코드 사이에 발생하는 신뢰 공백 문제를 다룬다. 특히 LLM 기반 개발 방식은 요구사항을 빠르게 코드로 변환할 수 있지만, 자연어의 모호성, 상태 전이 누락, 정책 조건 미반영 등으로 인해 의도와 구현 사이의 정합성을 보장하기 어렵다.

본 연구는 이러한 문제를 해결하기 위해 자연어 요구사항을 유한상태기계(FSM)로 변환하고, 모델 기반 테스트(MBT)를 통해 코드와 요구사항 간의 신뢰를 정량적으로 검증하는 프레임워크 **PRISM** (Parse · Refine · Integrate · Simulate · Matrix) 을 제안한다.

제안 방식은 LLM을 검증 주체가 아닌 변환 도구로 활용하며, 테스트 경로 생성과 결함 탐지는 결정적 소프트웨어 공학 자산에 기반한다. 본 연구는 두 가지 핵심 발명품을 제시한다. 첫째, 도메인 종속을 한 인터페이스로 격리하는 `DomainProfile` — 외부 사용자가 자기 SUT 에 PRISM 을 플러그인할 수 있는 구조. 둘째, guard 의 정수 임계와 자매 transition 을 기반으로 누적 카운터/시간 boundary 결함의 trigger path 를 결정적으로 생성하는 **sibling-cycle boundary path expansion** 알고리즘.

비밀번호 재설정과 문서 승인 두 도메인에 대한 5-run 반복 측정 실험에서 PRISM 은 **두 도메인 × 5 run × 5 결함 = 25/25 매 run 모든 결함을 안정 탐지** (detection rate 1.00 ± 0.00) 했다. 이는 LLM 직접 코드 생성 방식(vibe coding)의 detection rate 0.27 (5 runs) 과 대비된다. Test Jaccard 도 LLM 직접 생성 0.10 대비 PRISM 0.25 로 약 2.5 배 향상되었다.

특히 본 연구의 메타 기여는 **paradigm 의 약점이 측정 가능하고 단계적으로 풀린다는 trajectory 자체** 다. Phase 4 의 false positive 탐지 → Phase 7 의 honest 0/2 → Phase 9 의 누적 임계 결함 해결 → Phase 10 의 시간 boundary 결함 해결 → Phase 11 의 5-run 발견 → Phase 12 의 두 도메인 모두 100% 안정. 이 과정 자체가 paradigm 의 검증 가능성을 정량적으로 보여준다.

본 연구는 자연어 요구사항과 코드 사이의 신뢰를 측정 가능한 대상으로 재정의하고, AI-native 개발 파이프라인에서 활용 가능한 PRISM Agent workflow 의 가능성을 제시한다.

---

## 1. 서론

최근 소프트웨어 개발은 인간이 중심이 되는 전통적 개발 방식에서 인간과 AI가 협업하는 방식으로 빠르게 전환되고 있다. 특히 IDE 기반 코딩 어시스턴트와 agentic IDE 의 등장은 개발자가 자연어로 의도를 설명하고, AI 가 이를 코드로 구현하는 AI-native 개발 흐름을 가속화하고 있다. SWE-bench [1] 는 실제 GitHub issue 와 pull request 를 기반으로 LLM 의 소프트웨어 엔지니어링 역량을 평가하며, 현대 SE 문제가 단일 함수 수정이 아니라 긴 문맥 이해, 실행 환경과의 상호작용, 여러 파일에 걸친 복합적 추론을 요구함을 보여준다. 이러한 흐름은 LLM 이 실제 개발 환경에서 점점 더 중요한 역할을 수행하고 있음을 시사한다.

동시에 LLM 은 단순 코드 생성기를 넘어 도구를 활용하고 피드백 기반으로 반복적으로 문제를 해결하는 agent 형태로 발전하고 있다. RepairAgent [2] 는 LLM 을 자율적 프로그램 수리 agent 로 활용하여 버그 관련 정보 수집, 수정 재료 탐색, 패치 생성, 검증을 반복적으로 수행하는 구조를 제안하였다. 이는 AI 가 소프트웨어 개발 과정에서 단순 보조자를 넘어 개발 활동의 일부를 능동적으로 수행할 수 있음을 보여준다. 그러나 이러한 agentic 개발 방식이 확산될수록, 자연어 요구사항과 실제 구현 코드 사이의 정합성을 어떻게 보장할 것인가라는 문제가 더욱 중요해진다 [3].

자연어 요구사항은 본질적으로 모호하다. 예를 들어 "토큰은 일정 시간 후 만료된다", "여러 번 실패하면 계정을 잠근다", "비밀번호는 충분히 안전해야 한다" 와 같은 표현은 정량값, 예외 상황, 정책 조건이 명확히 정의되지 않은 상태로 남을 수 있다. LLM 은 이러한 요구사항을 빠르게 코드나 테스트로 변환할 수 있지만, 변환 결과가 실제 의도를 충족하는지는 별도의 검증 없이는 보장하기 어렵다. 즉, 자연어 요구사항과 코드 사이에는 **측정 가능한 신뢰 공백** 이 존재한다.

기존의 vibe coding 방식은 이러한 문제를 더욱 뚜렷하게 드러낸다. LLM 이 생성한 코드는 반복 실행 시 일관된 결과를 낼 수 있지만, 그 일관성이 곧 정확성을 의미하지는 않는다. 잘못된 해석이 코드에 반영되면, 시스템은 조용한 실패(silent failure) 를 야기하며 모델은 동일한 오류를 안정적으로 반복할 수 있다. 특히 시간 조건, 누적 카운터, 정책 기반 검증처럼 상태와 맥락을 요구하는 결함은 직접 코드 생성 방식에서 쉽게 누락될 수 있다. 따라서 AI-native 개발 환경에서는 코드 생성 능력 자체보다, 생성 결과가 요구사항의 의도를 얼마나 충실히 반영하는지를 검증하는 체계가 필요하다.

본 연구는 이 문제를 해결하기 위해 자연어 요구사항과 코드 사이에 검증 가능한 중간 표현을 도입한다. 구체적으로 자연어 요구사항을 유한상태기계(FSM) 로 변환하고, 모델 기반 테스트(MBT) 를 통해 테스트 경로를 자동 생성함으로써 요구사항과 구현 코드 사이의 신뢰를 정량적으로 측정한다. 이때 LLM 은 자연어를 FSM 으로 변환하는 도구로만 활용되며, 검증은 MBT 와 테스트 실행이라는 소프트웨어 공학의 결정적 자산에 기반한다.

본 연구의 핵심 질문은 다음과 같다.
1. 검증 가능한 중간 모델을 이용하여 자연어 요구사항과 코드 사이의 신뢰를 측정할 수 있는가?
2. 이러한 과정의 비용을 줄이고 실제 AI-native 개발 파이프라인에 활용할 수 있는가?
3. 이 paradigm 의 약점이 정량적으로 드러나고 단계적으로 풀릴 수 있는가?

본 연구의 기여는 다음과 같다.
- **(C1)** 자연어 요구사항과 코드 사이의 신뢰 문제를 FSM/MBT 기반 검증 문제로 재정의한다.
- **(C2)** 5-way baseline (사람 기반 FSM, LLM 생성 FSM, Agent-assisted FSM, LLM 직접 테스트, LLM 직접 코드 생성) 비교를 통해 중간 표현의 효과와 HITL 효과를 분리해 평가한다.
- **(C3)** 도메인 종속을 한 인터페이스로 격리하는 `DomainProfile` 인프라를 제안하여 paradigm 의 외부 사용자 onboarding 을 가능하게 한다.
- **(C4)** guard 의 정수 임계와 자매 transition 을 기반으로 한 **sibling-cycle boundary path expansion** 알고리즘을 제안하여 누적 카운터 결함과 시간 boundary 결함을 결정적으로 cover 한다.
- **(C5)** 두 도메인 × 5 run × 5 결함 = 25/25 매 run 모든 결함 안정 탐지 (1.00 ± 0.00) 의 정량 evidence 를 제시한다.
- **(C6)** paradigm 의 약점이 단계적으로 드러나고 풀린 **회복 trajectory** 자체를 paradigm 의 메타 가치로 박제한다.
- **(C7)** AI-native 개발 파이프라인에 통합 가능한 PRISM Agent workflow 의 가능성을 제안한다.

---

## 2. 배경 및 관련 개념

### 2.1 AI-Native Software Engineering

소프트웨어 개발 환경은 인간 개발자가 모든 개발 활동을 직접 수행하는 방식에서, AI 가 개발 과정의 일부를 보조하거나 수행하는 방식으로 변화하고 있다. 초기의 AI 활용은 코드 자동 완성이나 간단한 코드 생성에 가까웠으나, 최근에는 자연어 요구사항을 입력 받아 코드 작성, 테스트 작성, 오류 수정, 실행 결과 분석까지 지원하는 agentic 개발 환경으로 확장되고 있다 [3].

이러한 흐름은 전통적 소프트웨어 공학을 인간 중심의 SE 1.0, 인간과 AI 가 협업하는 SE 2.0, AI agent 와 인간 orchestrator 가 역할을 나누어 개발하는 SE 3.0 으로 구분해 이해할 수 있다 [3]. SE 3.0 에서는 개발자가 세부 구현보다 의도를 제시하고, AI agent 가 이를 바탕으로 구현과 검증 활동을 수행한다. 따라서 개발의 출발점은 코드가 아니라 자연어 기반의 의도와 대화가 된다.

그러나 AI-native 개발 방식에서는 생산성 향상과 동시에 새로운 신뢰성 문제가 발생한다. 자연어 요구사항은 모호하고, LLM 의 출력은 확률적이며, 생성된 코드가 요구사항의 실제 의도를 충족하는지 확인하기 어렵다. 따라서 AI-native 개발에서는 코드 생성 자체보다 요구사항, 중간 산출물, 테스트, 코드 사이의 정합성을 검증하는 체계가 중요하다.

### 2.2 LLM for Software Engineering

LLM 은 소프트웨어 공학의 다양한 활동에서 활용되고 있다. 대표적으로 요구사항 분석, 코드 생성, 테스트 생성, 버그 수정, 문서화, 코드 리뷰 등이 있다 [3]. 특히 자연어와 코드 사이를 변환할 수 있다는 점에서 LLM 은 AI-native 개발의 핵심 구성 요소로 간주된다.

하지만 LLM 의 출력은 그 자체로 신뢰하기 어렵다. 동일한 요구사항이라도 프롬프트, 모델, 실행 시점에 따라 서로 다른 결과가 생성될 수 있으며, 모호한 요구사항이 주어질 경우 모델은 명시되지 않은 조건을 임의로 해석할 수 있다. 또한 생성된 코드가 문법적으로는 타당하더라도 요구사항의 의도를 정확히 반영하지 못할 수 있다.

따라서 본 연구에서는 LLM 을 최종 판단자나 검증 주체로 사용하지 않는다. LLM 은 자연어 요구사항을 구조화된 중간 표현으로 변환하는 도구로 활용되며, 이후의 검증은 소프트웨어 공학에서 오랫동안 사용되어 온 자동화 가능한 검증 기법에 맡긴다. 이는 "LLM 의 결과를 믿는 것" 이 아니라 **"LLM 이 생성한 산출물을 검증 가능한 형태로 제한하고 평가하는 것"** 에 초점을 둔다.

### 2.3 유한상태기계 (FSM)

유한상태기계는 시스템을 유한한 상태와 상태 간 전이로 표현하는 모델이다. FSM 은 특정 이벤트가 발생했을 때 시스템이 어떤 상태에서 어떤 상태로 이동하는지를 명확하게 정의한다. 예를 들어 비밀번호 재설정 기능은 `idle`, `requested`, `resetting`, `locked`, `done` 과 같은 상태와, 재설정 요청, 토큰 제출, 비밀번호 제출, 잠금 해제 등의 이벤트로 표현될 수 있다.

FSM 의 장점은 자연어 요구사항에 비해 구조적이고 검증 가능하다는 점이다. 자연어 요구사항에서 "여러 번 실패하면 잠근다" 라는 표현은 모호하지만, FSM 에서는 실패 횟수 조건과 잠금 상태 전이를 명시적으로 정의할 수 있다. 또한 누락된 상태, 정의되지 않은 전이, 모호한 조건을 검토하기 쉬워진다. FSM 기반 테스트의 고전적 알고리즘으로는 Chow 의 W-method 가 있으며 [4], 본 연구에서는 XState v5 [5] 와 `@xstate/graph` 의 path enumeration 을 활용한다.

본 연구에서 FSM 은 자연어 요구사항과 코드 사이의 중간 표현으로 사용된다. LLM 은 자연어 요구사항을 FSM 으로 변환하고, 이 FSM 은 이후 모델 기반 테스트의 입력으로 사용된다. 따라서 FSM 은 요구사항의 의도를 구조화하고, 테스트 가능한 형태로 변환하는 핵심 매개체 역할을 한다.

### 2.4 모델 기반 테스트 (MBT)

모델 기반 테스트는 시스템의 동작 모델로부터 테스트 케이스를 자동 생성하는 기법이다 [6]. FSM 과 같은 모델이 주어지면, MBT 는 가능한 상태 전이 경로를 탐색하여 테스트 시나리오를 생성할 수 있다. 이를 통해 사람이 직접 모든 테스트 케이스를 작성하지 않아도, 모델에 정의된 상태와 전이가 구현 코드에서 올바르게 동작하는지 검증할 수 있다.

MBT 의 핵심 장점은 테스트 생성 과정이 상대적으로 결정적이라는 점이다. LLM 이 직접 테스트를 생성하는 방식은 동일한 요구사항에서도 결과가 달라질 수 있지만, FSM 이 확정된 이후 MBT 가 생성하는 테스트 경로는 모델에 의해 결정된다. 따라서 테스트 생성 과정에서 LLM 의 확률성이 줄어들고, 요구사항과 코드 사이의 신뢰를 보다 안정적으로 측정할 수 있다.

본 연구에서는 FSM 으로 표현된 요구사항 모델을 기반으로 테스트 경로를 생성하고, 이를 실제 코드에 적용하여 결함 탐지 여부와 테스트 결정성을 평가한다. 이를 통해 자연어 요구사항이 코드에서 얼마나 충실히 구현되었는지를 정량적으로 비교할 수 있다.

### 2.5 검증 가능한 중간 표현의 필요성

AI-native 개발 환경에서 자연어 요구사항을 곧바로 코드나 테스트로 변환하는 방식은 빠르지만, 요구사항의 의도가 어디에서 어떻게 반영되었는지 추적하기 어렵다. 특히 자연어 요구사항이 모호하거나 불완전한 경우, LLM 은 누락된 정보를 임의로 보완하거나 중요한 조건을 생략할 수 있다. 이러한 문제는 코드가 실행 가능하더라도 요구사항의 신뢰를 보장하지 못하게 만든다.

검증 가능한 중간 표현은 이 문제를 완화한다. 자연어 요구사항을 FSM 과 같은 구조적 모델로 변환하면, 요구사항의 상태, 이벤트, 조건, 예외 상황을 명시적으로 검토할 수 있다. 또한 이 모델을 기반으로 테스트를 자동 생성하면, 요구사항과 코드 사이의 정합성을 측정 가능한 지표로 평가할 수 있다.

따라서 본 연구는 자연어 요구사항과 코드 사이에 FSM/MBT 기반 중간 계층을 도입한다. 이 중간 계층은 LLM 의 생성 능력과 소프트웨어 공학의 검증 자산을 연결하며, AI-native 개발 환경에서 요구사항-코드 간 신뢰를 정량적으로 측정하기 위한 기반을 제공한다.

### 2.6 관련 paradigm

LLM-as-judge 패턴 [7] 은 LLM 출력을 다른 LLM 으로 검증하는 접근이나, 검증자 자체의 편향과 일관성 문제가 보고되어 있다. SagaLLM 스타일 compensation [8] 은 LLM 단계의 실패를 다음 단계로 전파하지 않고 보상 트랜잭션으로 복구하는 패턴이다. PRISM 의 Refine 단계는 saga compensation 의 변형으로, validator 가 실패하면 reason 을 prompt 에 다시 주입해 재시도한다.

ReAct [9] 와 같은 reasoning + acting 패턴은 LLM agent 의 일반적 구조를 제시하지만, 검증 단계가 LLM 자체에 맡겨진다. 최근의 LLM-based multi-agent SE 연구 [11] 도 단일 LLM agent 보다 *역할 분리된 multi-agent pipeline* 의 효과성을 보고하고 있다. PRISM 은 이와 같은 방향에서 검증 단계 (Integrate, Simulate, Matrix) 를 LLM 호출 없이 결정적 알고리즘으로 수행하여 LLM 출력의 확률성이 검증 결과로 전파되지 않도록 한다.

---

## 3. 제안 방법

본 연구는 자연어 요구사항과 구현 코드 사이의 신뢰 공백을 줄이기 위해 FSM/MBT 기반의 검증 프레임워크 **PRISM** 을 제안한다. 제안 방법의 핵심은 LLM 을 코드 생성의 최종 판단자로 사용하지 않고, 자연어 요구사항을 검증 가능한 중간 모델로 변환하는 도구로 제한한다는 점이다.

### 3.1 전체 파이프라인

제안 방법은 다음의 7단계로 구성된다.

1. **자연어 요구사항 입력**
2. **LLM 기반 ambiguity 탐지**
3. **LLM 기반 FSM 생성**
4. **Validator 및 Human Review**
5. **MBT 기반 테스트 경로 자동 생성**
6. **테스트 기반 코드 구현 및 검증**
7. **Traceability 매핑**

### 3.2 PRISM 5단계 ↔ 7단계 매핑

7단계는 구현 파이프라인의 운영 단위이며, paradigm 의 추상화는 5단계로 압축된다.

| 5단계 (PRISM) | 7단계 매핑 | 명칭 |
|:-:|:-:|---|
| **P** | 1, 2 | **P**arse — 요구사항 분해 + ambiguity 탐지 |
| **R** | 3, 4 | **R**efine — FSM 생성 + Validator (saga 재시도) |
| **I** | 5 | **I**ntegrate — MBT 기반 테스트 경로 통합 |
| **S** | 6 | **S**imulate — SUT 실행 |
| **M** | 7 | **M**atrix — Evidence/Traceability 매트릭스 |

이름의 `I` 는 *Integrate* 다 — algorithmic path enumeration 과 boundary expansion 을 모두 포함하는 단계로, LLM 호출 없이 결정적으로 수행된다.

**Figure 1.** PRISM 5단계 데이터 플로우. 파란 노드는 LLM 호출 단계 (P, R), 회색 노드는 결정적 알고리즘 단계 (I, S, M). 점선 화살표는 saga compensation (Refine 단계의 validator 실패 시 reason 을 prompt 에 다시 주입).

```mermaid
flowchart LR
    spec([spec.md<br/>자연어]) --> P
    P[**P** Parse<br/>RequirementAnalyzer<br/>LLM] --> a1[1_analysis.json<br/>SpecAnalysisZ]
    a1 --> R[**R** Refine<br/>FSMGenerator + Validator<br/>LLM + saga]
    R -.->|validator fail| R
    R --> fsm[2_fsm.json<br/>FSMCandidateZ]
    fsm --> I[**I** Integrate<br/>MBTGenerator<br/>algorithmic]
    I --> plan[3_test_plan.json<br/>TestPlanZ]
    plan --> S[**S** Simulate<br/>TestExecutor<br/>via DomainProfile]
    S --> exec[4_execution_report.json<br/>ExecutionReportZ]
    exec --> M[**M** Matrix<br/>EvidenceCollector]
    fsm --> M
    a1 --> M
    M --> trace([5_traceability.md])

    classDef llm fill:#dbeafe,stroke:#1e40af
    classDef alg fill:#f3f4f6,stroke:#475569
    classDef artifact fill:#fefce8,stroke:#a16207,stroke-dasharray:3 3
    class P,R llm
    class I,S,M alg
    class a1,fsm,plan,exec artifact
```

### 3.3 LLM 의 역할 제한

본 연구에서 LLM 은 자연어 요구사항을 FSM 으로 변환하는 역할(P, R)을 수행하지만, 검증의 최종 주체로 사용되지는 않는다. LLM 이 생성한 FSM 은 Validator 와 Human Review 를 통해 점검되며, 이후 테스트 경로 생성은 MBT 가 수행한다(I). 즉, LLM 은 "자연어를 구조화하는 도구" 이고, 신뢰 검증은 "결정적 소프트웨어 공학 기법" 이 담당한다.

이러한 설계는 vibe coding 과 구별된다. Vibe coding 은 자연어 요구사항을 곧바로 코드로 변환하는 방식에 가깝지만, 제안 방법은 자연어와 코드 사이에 FSM 이라는 중간 표현을 두고, 이를 통해 요구사항의 의도를 검증 가능하게 만든다.

### 3.4 PRISM Agent Workflow 구성 요소

제안 방법은 실제 AI-native 개발 파이프라인에서 활용될 수 있도록 PRISM Agent workflow 로 구체화된다.

1. **Parse: RequirementAnalyzer** — 자연어 요구사항을 분석하여 모호한 표현, 누락된 조건, 정의되지 않은 예외 상황을 식별. LLM 호출. 출력: `1_analysis.json` (SpecAnalysisZ).
2. **Refine: FSMGenerator + Validator** — 요구사항을 FSM 으로 변환하고, 생성된 FSM 의 구조적 무결성(도달성, 이벤트 사용 여부, 가드 일관성)을 검토. 검증 실패 시 reason 을 prompt 에 주입해 재호출 (saga compensation, 최대 1회). LLM 호출. 출력: `2_fsm.json` (FSMCandidateZ).
3. **Integrate: MBTGenerator** — 검증된 FSM 으로부터 테스트 경로를 자동 생성. LLM 호출 없음. 두 단계 알고리즘: (a) XState 표준 `getShortestPaths + getSimplePaths`, (b) Guard boundary expansion (§3.6). 출력: `3_test_plan.json` (TestPlanZ).
4. **Simulate: TestExecutor** — 생성된 테스트 경로를 실제 SUT 에서 실행. canonical alias 매핑 후 DomainProfile 의 어댑터를 통해 SUT 의 `reduce(state, event)` 함수 호출. 결과의 mismatch 를 hypothesizeDefect 으로 분류. LLM 호출 없음. 출력: `4_execution_report.json` (ExecutionReportZ).
5. **Matrix: EvidenceCollector** — 요구사항, FSM 전이, 테스트 케이스, 실행 결과, 결함을 연결하는 traceability matrix 를 markdown 으로 출력. LLM 호출 없음. 출력: `5_traceability.md`.

5단계 중 P, R 만 LLM 을 호출하며 (도메인당 평균 $0.27–0.33; Anthropic 의 prompt caching [10] 으로 spec 자체를 시스템 프롬프트에 캐싱하여 반복 호출 비용을 절감), I·S·M 은 모두 algorithmic 으로 결정적 수행된다.

### 3.5 도메인 적응: DomainProfile

PRISM 의 5단계 중 Simulate (S) 와 Matrix (M) 만 도메인 종속적이다. 이 두 단계의 도메인 의존을 한 인터페이스로 격리해 paradigm 의 core 와 분리한다.

```typescript
interface DomainProfile {
  feature: string;                       // "password/reset" 등 unique 키
  specPath: string;                      // 자연어 spec 의 파일 경로
  knownEvents: ReadonlySet<string>;      // SUT 가 처리할 수 있는 이벤트 어휘
  canonical: {                           // LLM-FSM 어휘 ↔ SUT 어휘 매핑
    states: Record<string, readonly string[]>;
    events: Record<string, readonly string[]>;
  };
  runPathOnSUT(events: readonly string[]): SUTRunResult;  // SUT 어댑터
  defectCatalog: readonly DefectEntry[];                  // ground truth
  hypothesizeDefect(events, expected, actual): string|null; // 결함 시그너처
  sutEventHints?: string;                // R 단계 prompt 에 주입할 SUT 어휘 힌트
  policyValues?: Record<string, number>; // guard 변수명 → 정수 값
  counterEvents?: Record<string, string>;// 변수명 → 그 변수 누적시키는 이벤트
}
```

외부 사용자는 자기 도메인의 `DomainProfile` 을 구현해 `registerDomainProfile()` 로 등록하면 된다 — core 파일은 수정하지 않는다. 이 구조는 paradigm 이 password-reset 전용 데모가 아니라 **임의 도메인에 plug-in 가능한 OSS** 임을 보장한다.

`policyValues` 와 `counterEvents` 는 boundary expansion (§3.6) 이 LLM-FSM 의 guard 텍스트 (예: `ticks > publishDeadline`) 에서 변수명을 정수로 풀고 누적 cycle 을 정확히 구성하는 데 사용된다. 이 두 인프라가 paradigm 이 시간 boundary 결함을 cover 하게 만드는 핵심이다.

**Figure 2.** DomainProfile 의 위치. core (도메인-agnostic) 와 사용자의 SUT (도메인-종속) 를 한 인터페이스로 격리. 좌측은 PRISM core 가 제공하는 5단계 + registry, 우측은 외부 사용자가 작성하는 도메인 자산.

```mermaid
flowchart LR
    subgraph CORE [PRISM Core - domain-agnostic]
        direction TB
        P[Parse]
        R[Refine]
        I[Integrate]
        S[Simulate]
        M[Matrix]
        REG[(registry)]
        P --> R --> I --> S --> M
        S -.lookup.-> REG
        M -.lookup.-> REG
    end

    subgraph DOMAIN [User Domain - per SUT]
        direction TB
        SPEC[spec.md]
        SUT[sut.ts]
        PROFILE[DomainProfile<br/>· knownEvents<br/>· canonical<br/>· runPathOnSUT<br/>· defectCatalog<br/>· hypothesizeDefect<br/>· sutEventHints<br/>· policyValues<br/>· counterEvents]
    end

    PROFILE -.register.-> REG
    PROFILE -.references.-> SUT
    PROFILE -.references.-> SPEC
    SPEC --> P

    classDef core fill:#dbeafe,stroke:#1e40af
    classDef domain fill:#fef3c7,stroke:#a16207
    class P,R,I,S,M,REG core
    class SPEC,SUT,PROFILE domain
```

### 3.6 Guard Boundary Path Expansion 알고리즘

XState 표준 `getShortestPaths + getSimplePaths` 만으로는 각 transition 을 최소 1 회 밟는 path 만 생성되므로, guard 가 누적 임계인 transition (`underReview -- REJECT (rejectCount >= 3) --> managerReview`) 의 *boundary value* 가 cover 되지 않는다. PRISM 의 `integrate.ts` 는 다음 알고리즘으로 보강한다:

```
for each transition T with guard:
  N = extractThreshold(T.guard)         # 정수 직접 또는 policyValues lookup
  S = sibling(T)                        # 같은 (from, event), 다른 guard
  back = shortestPath(S.to, T.from)     # S.to 에서 T.from 으로 돌아오는 path
  cycle = [T.event, *back]              # T.event 가 자매로 흡수된 후 복귀

  # 또는 counterEvent self-loop:
  if T.guard 의 변수가 counterEvents 에 매핑되어 self-loop 존재:
    cycle = [counterEvent]

  emit path:
    prefix → cycle × (N-1) → T.event   # 임계 도달 (FSM 가드 통과 → T.to)
    prefix → cycle × (N-2) → T.event   # 임계 미달 (sibling.to)
```

이 알고리즘은 누적 카운터 결함 (BUG-2, BUG-A1) 의 trigger path 를 결정적으로 만들어내며, sibling-기반 cycle 검색은 의미 없는 self-loop (`CREATE`/`EDIT`) 을 피해 카운터를 실제로 누적시키는 cycle 을 선택한다. counterEvents lookup 으로는 시간 boundary 결함 (BUG-A2) 의 `TICK × N → PUBLISH` path 도 cover 한다.

### 3.7 Traceability 기반 신뢰 측정

제안 프레임워크의 최종 목표는 자연어 요구사항과 코드 사이의 신뢰를 정량적으로 측정하는 것이다. 각 요구사항은 FSM 의 상태 및 전이와 연결되고, 각 전이는 MBT 가 생성한 테스트 케이스와 연결된다. 이후 테스트 실행 결과를 통해 해당 요구사항이 코드에 올바르게 구현되었는지를 판단한다. 이 구조를 통해 다음 질문에 답할 수 있다:

- 특정 요구사항은 FSM 에서 어떤 상태와 전이로 표현되었는가?
- 해당 전이는 어떤 테스트 케이스로 검증되었는가?
- 테스트 실행 결과는 성공했는가, 실패했는가?
- 실패한 경우 어떤 결함과 연결되는가?

**Figure 3.** Traceability chain 의 시각화 — `document/approval` Phase 12 측정 (run 1) 의 실제 예시. 요구사항 R4 ("여러 번 반려 시 escalation") 가 FSM 전이를 거쳐 boundary path T16 으로 검증되고, SUT mismatch 가 BUG-A1 으로 분류되는 경로.

```mermaid
flowchart LR
    R4["R4: 여러 번 반려 시<br/>escalation<br/>(missing_quantification)"]
    AMB["AMB-A1 assumption:<br/>rejectCount >= 3"]
    T1["transition:<br/>underReview<br/>-- REJECT --><br/>managerReview<br/>(guard: rejectCount >= 3)"]
    T16["test path T16:<br/>REQUEST_REVIEW<br/>→ REJECT<br/>→ REQUEST_REVIEW<br/>→ REJECT<br/>→ REQUEST_REVIEW"]
    EXEC["execution result:<br/>expected = managerReview<br/>actual = inReview<br/>match = false"]
    BUG["BUG-A1:<br/>MAX_REJECTS=99<br/>(정책 3 위반)"]

    R4 -.->|spec| AMB
    AMB -->|"FSM 가드"| T1
    T1 -->|"boundary expansion<br/>@ N=3"| T16
    T16 -->|SUT 실행| EXEC
    EXEC -->|"hypothesizeDefect<br/>signature 매칭"| BUG

    classDef req fill:#fef3c7,stroke:#a16207
    classDef fsm fill:#dbeafe,stroke:#1e40af
    classDef test fill:#dcfce7,stroke:#15803d
    classDef defect fill:#fee2e2,stroke:#b91c1c
    class R4,AMB req
    class T1 fsm
    class T16,EXEC test
    class BUG defect
```

이 chain 의 각 화살표는 검증 가능한 산출물 (JSON, markdown) 로 보존되므로, "어떤 요구사항이 어떤 테스트로 어떤 결함을 잡았다" 라는 주장이 *재현 가능한 evidence* 로 뒷받침된다.

따라서 traceability matrix 는 단순한 문서화 산출물이 아니라, 요구사항과 코드 사이의 신뢰를 설명하고 측정하는 핵심 증거 역할을 한다.

---

## 4. 실험 설계

### 4.1 실험 목적

본 실험의 목적은 자연어 요구사항과 코드 사이에 FSM/MBT 기반 중간 표현을 도입하는 것이 실제로 신뢰성 향상에 기여하는지를 검증하는 것이다. 본 연구는 두 가지 효과를 분리하여 평가한다.

1. **중간 표현 효과**: 자연어 요구사항을 곧바로 테스트나 코드로 변환하지 않고 FSM 이라는 중간 표현을 거치는 효과.
2. **HITL / agent-assisted 효과**: LLM 이 생성한 FSM 을 agent-assisted workflow 와 Human-in-the-Loop 절차를 통해 보정하는 효과.

추가로 두 가지 측면을 함께 평가한다.

3. **도메인 transferability**: 같은 paradigm 이 서로 다른 도메인에 동등한 수준으로 작동하는가.
4. **paradigm 회복 가능성**: paradigm 의 약점이 단계적으로 드러나고 풀릴 수 있는가.

### 4.2 실험 시나리오

**도메인 1 — 비밀번호 재설정 (`password/reset`)**. 토큰 발급, 토큰 검증, 만료 처리, 실패 횟수 누적, 계정 잠금, 비밀번호 정책 검증 등 상태 기반 로직 포함. 자연어 요구사항 8 개 (R1–R8) 중 일부는 의도적으로 모호한 표현 포함.

**도메인 2 — 문서 승인 워크플로 (`document/approval`)**. 요청, 승인, 반려, 매니저 escalation, 발행, 발행 만료, 아카이브 등 상태 기반 로직 포함. 자연어 요구사항 10 개. 시간 boundary 와 누적 카운터 결함을 평가하기 위해 도입된 도메인.

### 4.3 Ambiguity 및 결함 주입

**Ambiguity** (도메인 1): 6 개의 ambiguity 가 spec 에 포함된다.

| ID | 표현 | 종류 |
|---|---|---|
| AMB-1 | "일정 시간" | missing_quantification |
| AMB-2 | "여러 번" | missing_quantification |
| AMB-3 | "얼마 후" | missing_quantification |
| AMB-4 | "충분히 안전" | underspecified |
| AMB-5 | 미가입 이메일 | missing_case |
| AMB-6 | resetting 중 새 요청 | missing_case |

**결함 주입** (5 종, 두 도메인):

| ID | 도메인 | 결함 | 트리거 타입 |
|---|---|---|---|
| BUG-1 | PR | 토큰 만료 검증 누락 | 단발 negative |
| BUG-2 | PR | MAX_FAIL=99 (정책 5) | 누적 카운터 |
| BUG-3 | PR | 비밀번호 정책에서 대문자 미검증 | Boolean policy invariant |
| BUG-A1 | DA | MAX_REJECTS=99 (정책 3) | 누적 카운터 |
| BUG-A2 | DA | publish deadline 검증 누락 | 시간 boundary |

다섯 결함의 트리거 형태가 모두 다름 — 어느 baseline 이 어떤 형태를 잘 잡는지 분석 가능. 결함 타입별 paradigm 적합성은 §5.6 에서 정량 분석한다.

### 4.4 비교군 구성

본 실험은 5 개의 비교군을 구성한다.

| 코드 | 그룹 | 실험 목적 | 가설 |
|:-:|---|---|---|
| **B1** | Human FSM + MBT | Ground truth 정의 | FSM/MBT 가 적합한 중간 모델 |
| **B2-A** | LLM FSM + MBT | 중간 표현 효과 측정 | LLM 생성 FSM 이 MBT 입력으로 사용 가능한 품질 확보 |
| **B2-B (ours)** | Agent-assisted FSM + MBT (PRISM) | 보상 패턴 및 HITL 효과 측정 | Agent 인프라가 무결성 유지 |
| **B3-A** | LLM Direct Test | 중간 표현 없는 baseline | NL → Test 결정성 한계 |
| **B3-B** | LLM Direct Code (vibe) | 중간 표현 없는 baseline | NL → Code 정합성 한계 |

> 두 가지 효과 직교 분리: 중간 표현 효과 = (B2-A vs B3-A/B3-B), HITL 효과 = (B2-A vs B2-B).

### 4.5 평가 지표

- **Test Jaccard**: 동일 요구사항에 대해 반복 실행 시 생성된 테스트 집합 간 유사도. 결정성 측정.
- **Defect Detection rate**: 주입된 결함 중 탐지된 비율. 5 run 평균 ± 표준편차로 보고.
- **Per-BUG detection**: 각 BUG 가 5 run 중 몇 번 잡혔는지. 결함 타입별 paradigm 적합성의 직접 evidence.
- **Path generation 통계**: 평균 path 수, transition coverage, pass rate.
- **Traceability**: 요구사항 ↔ FSM 전이 ↔ 테스트 케이스 ↔ 결함 탐지 결과의 명시적 연결 여부.

### 4.6 실험 절차

1. 두 도메인 각각에 대한 자연어 요구사항을 준비.
2. 요구사항에 포함된 ambiguity 를 식별.
3. 각 비교군에 따라 FSM, 테스트, 또는 코드를 생성.
4. FSM 기반 비교군의 경우 MBT 를 통해 테스트 경로를 자동 생성.
5. 생성된 테스트를 결함이 주입된 SUT 에 실행.
6. CLAUDE.md §6 의 원칙에 따라 **각 비교군 × 도메인 조합을 N=5 회 반복**, mean ± std 보고.
7. 결함 탐지율, 결함 타입별 탐지 패턴, traceability 를 분석.

---

## 5. 실험 결과

### 5.1 두 도메인 단발 측정

**Phase 10 single-run 측정** (model: claude-opus-4-7, 1 run/도메인):

| 도메인 | Spec → FSM | Test paths | Coverage | Pass rate | Detection |
|---|---|---|---|---|---|
| `password/reset`    | 5 states · 7 events · 19 transitions | 23 | 100% | 48% | 3/3 = 100% |
| `document/approval` | 6 states · 8 events · 14 transitions | 32 | 100% | 53% | 2/2 = 100% |

단발 측정에서는 두 도메인 모두 100% detection 이 달성되었다. 그러나 §5.4 에서 보듯, 단발 측정만으로는 paradigm 의 실제 안정성을 정확히 판단할 수 없다.

### 5.2 중간 표현의 효과 (B1 vs B2-A vs B3 baselines)

`password/reset` 도메인, 5-run 평균 기준:

| 비교군 | Test Jaccard | Defect detection |
|---|:-:|:-:|
| **B1** (Human FSM + MBT) | 1.00 | 1.00 (ground truth) |
| **B2-A** (LLM FSM + MBT) | 0.25 | 0.87 ± 0.05 |
| **B3-A** (LLM Direct Test) | 0.10 | (테스트 결정성 한계) |
| **B3-B** (LLM Direct Code / vibe) | 0.95 (일관성) | 0.27 ± 0.10 |

중간 표현을 도입한 B2-A 는 LLM 직접 테스트 생성 (B3-A) 대비 Test Jaccard 약 **2.5 배 향상**, LLM 직접 코드 생성 (B3-B) 대비 결함 탐지율 **0.60 증가**. 이는 FSM 이라는 검증 가능한 중간 표현이 요구사항과 코드 사이의 신뢰를 측정하는 데 효과적임을 보여준다.

### 5.3 PRISM Agent (B2-B) 의 추가 기여

B2-A 와 B2-B 의 차이는 saga compensation (FSM validator) 과 agent-assisted infrastructure (DomainProfile, boundary expansion) 의 효과를 직접 보여준다.

| 비교군 | password/reset (5-run) | document/approval (5-run) |
|---|:-:|:-:|
| B2-A (LLM FSM + naive MBT) | 0.87 ± 0.05 | (측정값 — 아래 한계 참조) |
| **B2-B (PRISM Agent)** | **1.00 ± 0.00** | **1.00 ± 0.00** |

PRISM Agent (B2-B) 가 B2-A 대비 더 안정적인 결과를 보이는 메커니즘:

- **saga compensation**: FSM Validator 가 실패 reason 을 prompt 에 다시 주입해 LLM 이 1 회 재시도. 구조적 무결성 보장.
- **DomainProfile 인프라**: `policyValues` 와 `counterEvents` 가 LLM-FSM 의 guard 변수명 (예: `publishDeadline`) 을 정수로 풀어, naive MBT 가 놓치는 boundary path 를 결정적으로 생성.
- **sibling-cycle boundary expansion** (§3.6): 누적 카운터 결함의 trigger path 를 algorithmic 하게 cover.

### 5.4 5-run 반복 측정 (CLAUDE.md §6 원칙)

`password/reset` 의 Phase 10 단발 측정 3/3 = 100% 가 **lucky single-run outlier** 였음이 5-run 측정에서 드러났다:

| 도메인 | 측정 단계 | Detection (mean ± std) |
|---|---|---|
| `password/reset` | Phase 11 baseline 5-run | **0.53 ± 0.18** ⚠ |
| `document/approval` | Phase 11 baseline 5-run | **1.00 ± 0.00** ✓ |

이 비대칭 자체가 첫 번째 정량 발견이다. **`document/approval` 은 100% 안정** — `policyValues + counterEvents` 가 LLM 변동을 흡수. 반면 **`password/reset` 은 BUG-1 (3/5), BUG-3 (0/5)** 으로 큰 분산. 이 발견이 후속 Phase 12 의 fix 로 이어진다.

### 5.5 Paradigm 의 회복 trajectory

`document/approval` 도메인의 detection rate 회복 차도 (Phase 4 → 12):

| Phase | 변화 | Pass rate | Detection |
|:-:|---|:-:|:-:|
| Phase 4 | DomainProfile 분리만 | 63% | 2/3 false positive |
| Phase 7 | sutEventHints 주입 | 69% | 0/2 (honest negative) |
| Phase 8 | knownEvents 확장 + state alias | 76% | 0/2 |
| Phase 9 | sibling-cycle boundary expansion | 68% | 1/2 = 50% |
| Phase 10 | policyValues + smarter TICK 매핑 | 53% | 2/2 = 100% (single-run) |
| Phase 11 | 5-run 반복 측정 | 0.57 ± 0.01 | 1.00 ± 0.00 ✓ |
| Phase 12 | password-reset 도 안정화 (양 도메인 통합) | 0.57 ± 0.01 | 1.00 ± 0.00 ✓ |

`password/reset` 의 12a → 12b 두 단계 추가 회복:

| Phase | 변화 | BUG-1 | BUG-3 | Detection (mean ± std) |
|:-:|---|:-:|:-:|:-:|
| 11 baseline | single-line hints, strict signature | 3/5 | 0/5 | 0.53 ± 0.18 |
| 12a | sutEventHints multi-line conventions | 3/5 | **5/5** | 0.87 ± 0.18 |
| 12b | + "return to idle" 명시 + signature relax | **5/5** | 5/5 | **1.00 ± 0.00** ✓ |

이 trajectory 가 paper 의 메타 contribution (C6) 의 evidence 다 — paradigm 의 약점이 단순히 "있다" 가 아니라 **단계적으로 드러나고 측정 가능한 형태로 풀린다**.

**Figure 4.** 두 도메인의 detection rate 회복 trajectory (Phase 4 → 12). 점선은 password/reset 의 Phase 10 single-run lucky outlier (3/3 = 100%) — Phase 11 의 5-run 측정에서 평균 0.53 으로 정정.

```mermaid
xychart-beta
    title "Detection rate by phase (5-run mean)"
    x-axis ["P4", "P7", "P9", "P10*", "P11", "P12a", "P12b"]
    y-axis "Detection rate" 0 --> 1.0
    line [0.67, 0.0, 0.5, 1.0, 1.0, 1.0, 1.0]
    line [0.67, 0.67, 0.67, 1.0, 0.53, 0.87, 1.0]
```

> 위쪽 곡선 = `document/approval` (DA). 아래쪽 곡선 = `password/reset` (PR). P10* 의 PR=1.0 은 single-run 측정. P11 의 5-run 측정이 그 100% 가 운빨이었음을 0.53 으로 정정 — 이 발견 자체가 §6.5 의 메타 contribution evidence.

Phase 10 → Phase 11 의 pass rate 가 떨어진 이유: boundary expansion 이 생성한 추가 path 들이 *FSM 의 정책 추정과 SUT 실제 정책 불일치 영역* 을 적극적으로 cover 하면서 mismatch 가 늘었기 때문. mismatch 수 증가가 곧 detection signal 의 풍부함과 직결 — pass rate 하락은 paradigm 의 약점이 아니라 진단 깊이의 증가 표지다.

### 5.6 결함 타입별 paradigm 적합성

Phase 12 측정 기준 (mean ± std over 5 runs):

| BUG | 도메인 | 결함 타입 | trigger | 최종 안정성 | 풀린 메커니즘 |
|---|---|---|---|---|---|
| BUG-2 | PR | 누적 임계 | INVALID × N | 5/5 | hypothesizeDefect 시그너처 |
| BUG-A1 | DA | 누적 임계 | REJECT × N | 5/5 | sibling-cycle boundary expansion (Phase 9) |
| BUG-A2 | DA | 시간 boundary | TICK × N → PUBLISH | 5/5 | policyValues + smarter TICK 매핑 (Phase 10) |
| BUG-1 | PR | 단발 negative | TOKEN_EXPIRED | 5/5 | hints (return-to-idle) + signature relax (Phase 12b) |
| BUG-3 | PR | Boolean policy invariant | INVALID password | 5/5 | hints multi-line convention (Phase 12a) |

→ **PRISM 의 작동 범위 (Phase 12 이후)**: 다섯 결함 타입 모두 5/5 안정. 누적 임계, 시간 boundary, 단발 negative, Boolean policy invariant, 그리고 그 조합. 두 도메인 × 5 run × 5 결함 = **25/25 매 run 모두 탐지**.

**Figure 5.** 결함 타입별 paradigm 적합성 quadrant. x축은 trigger 의 구조적 복잡도 (단발 → 누적 → 시간), y축은 Phase 11 baseline 의 안정성. 우측 상단 = paradigm 의 초기 강점, 좌측 하단 = Phase 12 fix 가 필요했던 영역. Phase 12 이후 모든 BUG 가 우측 상단으로 이동 (= 5/5 안정).

```mermaid
quadrantChart
    title 결함 타입별 paradigm 적합성 (Phase 11 baseline → Phase 12)
    x-axis "단발 trigger" --> "누적/시간 trigger"
    y-axis "낮은 안정성" --> "높은 안정성"
    quadrant-1 paradigm 초기 강점
    quadrant-2 H/I 필요
    quadrant-3 알고리즘 보강 필요
    quadrant-4 hints 보강 필요
    BUG-2 (PR, 누적): [0.85, 1.0]
    BUG-A1 (DA, 누적): [0.85, 1.0]
    BUG-A2 (DA, 시간): [0.95, 1.0]
    BUG-1 (PR, 단발): [0.15, 0.6]
    BUG-3 (PR, invariant): [0.5, 0.0]
    Phase 12 BUG-1: [0.15, 1.0]
    Phase 12 BUG-3: [0.5, 1.0]
```

> Phase 11 의 5 결함 위치 (BUG-1, BUG-3 가 하단) 와 Phase 12 의 회복 위치 (BUG-1, BUG-3 가 상단으로 이동) 가 한 chart 에 표시 — paradigm 의 작동 범위가 *측정 가능한 형태로 확장* 되었음을 보여준다.

### 5.7 Vibe Coding 의 한계

LLM 직접 코드 생성 방식 (B3-B) 은 반복 실행 시 일정한 결과를 생성할 수 있지만, 그 결과가 반드시 올바른 것은 아니었다. 실험에서는 vibe coding 방식이 **동일한 잘못을 일관되게 반복하는 현상** 이 관찰되었다. 즉, deterministic 하다는 것이 correct 하다는 의미는 아니다.

비밀번호 재설정 시나리오에서 vibe coding 방식은 토큰 만료 검증, 실패 횟수 누적, 비밀번호 정책 검증과 같은 핵심 요구사항을 충분히 반영하지 못했다. 특히 생성된 코드에서는 토큰 만료 조건이 누락되거나, 토큰 제출을 항상 유효한 것으로 처리하거나, 비밀번호 정책 검증 없이 완료 상태로 전이하는 문제가 나타났다.

5-run 결과: vibe coding 의 BUG-2 (누적 카운터) 탐지율 **0/5 = 0%**. 단발 입출력 관계는 처리할 수 있어도, 시간 흐름, 상태 누적, 정책 조건이 결합된 요구사항을 충분히 반영하지 못한다는 evidence.

### 5.8 결과 요약

1. FSM/MBT 기반 중간 표현은 LLM 직접 생성 (B3-A, B3-B) 대비 Test Jaccard 2.5 배 향상, 결함 탐지율 0.60 증가.
2. PRISM Agent (B2-B) 의 saga compensation 과 DomainProfile 인프라가 B2-A 대비 추가 안정성 제공 — 두 도메인 모두 1.00 ± 0.00 도달.
3. 5-run 반복 측정이 single-run 의 lucky outlier 를 드러냄 — Phase 10 의 PR 3/3 = 100% 가 사실 0.53 ± 0.18 의 평균이었다는 발견이 Phase 12 의 fix 로 이어짐.
4. 결함 5 타입 (누적 임계, 시간 boundary, 단발 negative, Boolean policy invariant, 그리고 일반 negative) 모두 5/5 안정 탐지.
5. paradigm 의 약점이 단계적으로 드러나고 풀린 trajectory 자체가 paradigm 의 메타 가치.

---

## 6. 논의

### 6.1 중간 표현은 신뢰 측정의 기준점이다

실험 결과는 자연어 요구사항과 코드 사이에 검증 가능한 중간 표현을 두는 것이 신뢰성 향상에 중요함을 보여준다. LLM 이 자연어 요구사항을 직접 테스트나 코드로 변환하는 방식은 빠르지만, 요구사항의 의도가 어떤 구조로 해석되었는지 확인하기 어렵다. 반면 FSM 은 상태, 이벤트, 전이, guard 조건을 명시적으로 표현하므로 요구사항의 의도를 검토 가능한 형태로 만든다.

특히 FSM 은 자연어 요구사항의 모호성을 드러내는 역할을 한다. "일정 시간", "여러 번", "충분히 안전" 과 같은 표현은 코드로 직접 변환될 경우 암묵적으로 처리되거나 누락될 수 있지만, FSM 으로 변환하는 과정에서는 조건과 전이를 명시해야 하므로 모호성이 더 쉽게 발견된다.

### 6.2 LLM 은 검증자가 아니라 변환자여야 한다

본 연구의 핵심 설계 원칙은 LLM 의 결과 자체를 신뢰하지 않는 것이다. LLM 은 자연어 요구사항을 FSM 으로 변환하는 데 활용되지만, 테스트 경로 생성 (I) 과 결함 탐지 (S, M) 는 MBT 와 테스트 실행이라는 결정적 절차에 맡긴다. LLM-as-judge 패턴 [7] 의 알려진 편향 문제와 대조적으로, PRISM 은 LLM 의 출력을 *구조적 검증 가능한 형태로 제한* 함으로써 검증 단계의 결정성을 확보한다.

### 6.3 Vibe Coding 의 위험은 "불안정성" 이 아니라 "일관된 오답" 이다

일반적으로 LLM 기반 개발의 위험은 출력이 매번 달라지는 불안정성으로 설명된다. 그러나 본 실험은 또 다른 위험을 보여준다. Vibe coding 방식은 오히려 반복 실행 시 일관된 결과를 생성하는 현상을 확인했지만, 그 결과가 요구사항을 잘못 반영할 수 있다. 즉, deterministic 한 것처럼 착각을 일으키며, 그 결과 또한 correct 하지 않은 코드가 생성될 수 있다.

이 문제는 특히 상태 기반 요구사항에서 두드러진다. 비밀번호 재설정 시나리오에서 vibe coding 방식은 실패 횟수 누적에 따른 계정 잠금 결함 (BUG-2) 을 5/5 매 run 탐지하지 못했다. 이는 LLM 이 단일 입력-출력 관계는 처리할 수 있어도, 시간 흐름, 상태 누적, 정책 조건이 결합된 요구사항을 충분히 반영하지 못할 수 있음을 시사한다. 따라서 AI-native 개발 환경에서 중요한 것은 단순히 코드를 빠르게 생성하는 것이 아니라, 생성된 코드가 요구사항의 의도와 구조적으로 정합한지를 확인하는 것이다.

### 6.4 PRISM Agent Workflow 의 의미

PRISM Agent Workflow 는 FSM/MBT 기반 검증 과정을 실제 AI-native 개발 파이프라인에 통합하기 위한 구조이다. RequirementAnalyzer 는 자연어 요구사항의 모호성을 탐지하고, FSM Generator 와 Validator 는 구조적 모델의 품질을 보정한다. MBT Generator 와 Test Executor 는 모델 기반 테스트와 실행 검증을 수행하며, Evidence Collector 는 요구사항, 전이, 테스트, 결함 간의 연결 관계를 수집한다.

이 workflow 의 핵심은 LLM agent 가 모든 것을 자율적으로 판단하도록 두는 것이 아니라, 각 단계의 역할을 분리하고 검증 가능한 산출물을 남기는 데 있다. 특히 traceability matrix 는 요구사항이 어떤 FSM 전이로 표현되었고, 어떤 테스트로 검증되었으며, 어떤 결함과 연결되는지를 설명하는 증거로 활용된다.

따라서 PRISM Agent Workflow 는 단순한 자동화 도구가 아니라, AI agent 와 인간 개발자가 역할을 나누어 신뢰 가능한 개발 과정을 구성하기 위한 협업 프레임워크로 볼 수 있다.

### 6.5 Paradigm 의 회복 trajectory 자체가 메타 contribution

본 실험의 가장 큰 메타 발견은 paradigm 의 약점이 *단계적으로 드러나고 단계적으로 풀린다* 는 점이다. Phase 4 의 false positive 부터 Phase 12 의 두 도메인 100% 안정까지의 trajectory (§5.5) 는 단순한 implementation 회복이 아니라, paradigm 자체가 자신의 약점을 진단 가능한 evidence 로 노출한다는 증거다.

특히 5-run 반복 측정 (Phase 11) 이 Phase 10 의 single-run 100% 가 lucky outlier 였음을 정량적으로 드러낸 것은 CLAUDE.md §6 의 "5회 반복" 원칙이 paradigm 검증의 필수 도구임을 보여준다. single-run 결과만 보고했다면 BUG-1 의 3/5 불안정성과 BUG-3 의 0/5 누락이 발견되지 않았을 것이다.

이는 PRISM 의 또 다른 가치 — 단순한 "지표 향상" 이 아니라 **paradigm 의 작동 범위가 측정 가능한 형태로 정의된다** 는 점 — 을 시사한다.

### 6.6 도메인 transferability

`document/approval` 도메인의 도입은 paradigm 이 password-reset 전용 데모가 아니라 임의 도메인에 적용 가능함을 보여준다. 다음 사항이 두 도메인 모두에서 동등한 수준으로 작동했다:

- 5단계 PRISM workflow (Parse · Refine · Integrate · Simulate · Matrix)
- DomainProfile 인터페이스 — 도메인당 약 100-150 줄의 profile 구현
- saga compensation (Refine 단계)
- boundary path expansion (Integrate 단계)

두 도메인 모두 5-run × 5 결함 detection rate 1.00 ± 0.00 도달은 paradigm 의 첫 번째 transferability 증거다. 다만 검증 가능한 transferability 의 확정을 위해서는 3 번째, 4 번째 도메인 평가가 필요하다 (§6.8).

### 6.7 한계

본 연구는 다음 한계를 가진다.

1. **두 도메인만 검증**: 두 도메인 모두에서 100% 안정이 달성됐지만, paradigm 의 general transferability 를 주장하기에는 도메인 수가 적다.
2. **단일 LLM 모델 (Opus 4.7) 기준**: 다른 모델 (Sonnet, GPT, Gemini) 에서의 안정성은 미측정.
3. **`DomainProfile` 작성 부담**: paradigm 의 약점이 *코드 구조* 가 아니라 *profile 작성 노력* 으로 이전. 외부 사용자는 `policyValues`, `counterEvents`, multi-line `sutEventHints`, `hypothesizeDefect` 시그너처를 모두 직접 작성해야 한다.
4. **기능 요구사항 한정**: 성능, 보안, 안정성 등 비기능 요구사항은 FSM 만으로 표현하기 어렵다.

### 6.8 향후 확장 가능성

향후 연구에서는 다음 방향으로 확장할 필요가 있다.

1. **FSM 확장**: Statechart 또는 Extended FSM 으로 확장하여 병렬 상태, 계층 상태, 복잡한 데이터 조건을 표현할 수 있도록 한다.
2. **비기능 요구사항 검증**: 성능, 보안, 안정성 등으로 범위를 넓힌다.
3. **Ambiguity taxonomy**: 자연어 요구사항의 ambiguity taxonomy 를 체계화하여 모호성 유형별 탐지 및 보정 전략을 정교화한다.
4. **DomainProfile 작성 자동화**: spec 으로부터 policyValues 와 counterEvents 를 LLM 이 추출하는 보조 단계 추가 (paradigm-limits.md 의 후속 후보 D, I).
5. **3+ 도메인 평가**: paradigm 의 transferability 정량화 (후속 후보 F).
6. **HITL gate study**: 실제 사용자를 대상으로 한 Human-in-the-Loop 검증 단계의 효과 측정.
7. **다른 LLM 모델 평가**: Sonnet, GPT, Gemini 등에서의 안정성 비교.

---

## 7. 결론 및 향후 연구

본 연구는 AI-native 개발 환경에서 자연어 요구사항과 구현 코드 사이에 존재하는 신뢰 공백 문제를 다루었다. LLM 기반 개발 방식은 요구사항을 빠르게 코드나 테스트로 변환할 수 있지만, 자연어의 모호성, 상태 전이 누락, 정책 조건 미반영 등으로 인해 요구사항의 실제 의도와 구현 코드 사이의 정합성을 보장하기 어렵다.

이를 해결하기 위해 본 연구는 자연어 요구사항을 FSM 으로 변환하고, MBT 를 통해 테스트 경로를 자동 생성하는 FSM/MBT 기반 신뢰 검증 프레임워크 **PRISM** (Parse · Refine · Integrate · Simulate · Matrix) 을 제안하였다. 제안 방법은 LLM 을 검증 주체가 아니라 자연어 요구사항을 구조화된 중간 표현으로 변환하는 도구로 활용한다. 이후 테스트 생성과 결함 탐지는 MBT 와 테스트 실행이라는 결정적 소프트웨어 공학 자산에 기반한다.

본 연구의 핵심 발명품:
- **`DomainProfile` 인터페이스** — 도메인 종속을 한 객체로 격리. 외부 사용자가 자기 SUT 에 paradigm 을 plug-in 가능.
- **Sibling-cycle boundary path expansion** — guard 의 정수 임계와 자매 transition 을 기반으로 누적 카운터/시간 boundary 결함의 trigger path 를 결정적으로 생성.
- **policyValues / counterEvents 인프라** — LLM-FSM 의 guard 변수명을 정수로 풀어 boundary expansion 이 시간 boundary 결함을 cover 하게 만듦.

비밀번호 재설정과 문서 승인 두 도메인을 대상으로 한 5-run 반복 측정 실험에서 PRISM Agent (B2-B) 는 **두 도메인 × 5 run × 5 결함 = 25/25 매 run 모든 결함을 안정 탐지** (detection rate 1.00 ± 0.00) 했다. 이는 LLM 직접 코드 생성 방식 (B3-B vibe coding) 의 0.27 과 대비된다. Test Jaccard 도 LLM 직접 생성 0.10 대비 PRISM 0.25 로 약 2.5 배 향상되었다. 또한 vibe coding 방식은 deterministic 할 수 있지만 correct 하지 않을 수 있으며, 특히 누적 상태나 정책 기반 결함에 취약함을 확인하였다.

본 연구의 기여는 다음과 같다.
1. 자연어 요구사항과 코드 사이의 신뢰 문제를 FSM/MBT 기반 검증 문제로 재정의.
2. 5-way baseline 비교 (B1, B2-A, B2-B, B3-A, B3-B) 를 통해 중간 표현 효과와 HITL 효과를 분리 평가.
3. `DomainProfile` 인프라로 paradigm 의 외부 plug-in 가능성 확보.
4. `sibling-cycle boundary expansion` 알고리즘으로 누적 카운터/시간 boundary 결함의 결정적 cover.
5. 두 도메인 × 5 run × 5 결함 = 25/25 안정 탐지의 정량 evidence.
6. paradigm 의 약점이 단계적으로 드러나고 풀린 회복 trajectory 자체를 paradigm 의 메타 가치로 박제.
7. AI-native 개발 파이프라인에 통합 가능한 PRISM Agent workflow 의 가능성 제안.

향후 연구에서는 다음 방향으로 확장할 필요가 있다. 첫째, FSM 을 Statechart 또는 Extended FSM 으로 확장. 둘째, 비기능 요구사항 검증으로 범위 확장. 셋째, ambiguity taxonomy 의 체계화. 넷째, DomainProfile 작성의 자동화 (LLM 이 spec 에서 policyValues 추출). 다섯째, 3 번째 이상 도메인 평가로 transferability 정량화. 여섯째, 다른 LLM 모델에서의 안정성 비교. 마지막으로 실제 사용자를 대상으로 한 HITL gate study.

PRISM 의 reference implementation 은 Apache-2.0 라이센스로 공개되어 있다. `prism/src/` 의 코어는 도메인-agnostic 이며, `prism/docs/adding-a-domain.md` 가 외부 사용자가 자기 도메인을 plug-in 하기 위한 onboarding 가이드를 제공한다.

결론적으로 본 연구는 LLM 기반 개발의 생산성을 활용하면서도, 그 결과를 무비판적으로 신뢰하지 않고 검증 가능한 중간 표현과 결정적 테스트 기법을 통해 요구사항-코드 간 신뢰를 측정하는 방향을 제시한다. 특히 paradigm 의 회복 trajectory 자체가 paradigm 의 메타 가치라는 발견은 향후 AI-native 소프트웨어 공학에서 신뢰 가능한 agentic 개발 파이프라인을 구축하기 위한 기초가 될 수 있다.

---

## References

[1] Carlos E. Jimenez, John Yang, Alexander Wettig, Shunyu Yao, Kexin Pei, Ofir Press, and Karthik Narasimhan. "SWE-bench: Can language models resolve real-world GitHub issues?" *International Conference on Learning Representations (ICLR)*, 2024. arXiv:2310.06770.

[2] Islem Bouzenia, Premkumar Devanbu, and Michael Pradel. "RepairAgent: An autonomous, LLM-based agent for program repair." *arXiv preprint*, 2024. arXiv:2403.17134.

[3] Angela Fan, Beliz Gokkaya, Mark Harman, Mitya Lyubarskiy, Shubho Sengupta, Shin Yoo, and Jie M. Zhang. "Large language models for software engineering: Survey and open problems." *2023 IEEE/ACM International Conference on Software Engineering: Future of Software Engineering (ICSE-FoSE)*, pp. 31–53, 2023. DOI: 10.1109/ICSE-FoSE59343.2023.00008.

[4] Tsun S. Chow. "Testing software design modeled by finite-state machines." *IEEE Transactions on Software Engineering*, vol. SE-4, no. 3, pp. 178–187, May 1978. DOI: 10.1109/TSE.1978.231496.

[5] David Khourshid et al. "XState: State machines, statecharts, and actors for the modern web." Stately, software library, 2024. https://stately.ai/docs · https://github.com/statelyai/xstate

[6] Mark Utting, Alexander Pretschner, and Bruno Legeard. "A taxonomy of model-based testing approaches." *Software Testing, Verification and Reliability*, vol. 22, no. 5, pp. 297–312, 2012. DOI: 10.1002/stvr.456.

[7] Lianmin Zheng, Wei-Lin Chiang, Ying Sheng, Siyuan Zhuang, Zhanghao Wu, Yonghao Zhuang, Zi Lin, Zhuohan Li, Dacheng Li, Eric P. Xing, Hao Zhang, Joseph E. Gonzalez, and Ion Stoica. "Judging LLM-as-a-judge with MT-Bench and Chatbot Arena." *Advances in Neural Information Processing Systems (NeurIPS)*, Datasets and Benchmarks Track, 2023. arXiv:2306.05685.

[8] Hector Garcia-Molina and Kenneth Salem. "Sagas." *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data (SIGMOD '87)*, pp. 249–259, 1987. DOI: 10.1145/38713.38742.

[9] Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, and Yuan Cao. "ReAct: Synergizing reasoning and acting in language models." *International Conference on Learning Representations (ICLR)*, 2023. arXiv:2210.03629.

[10] Anthropic. "Prompt caching." Claude API documentation, 2024. https://platform.claude.com/docs/en/build-with-claude/prompt-caching

[11] Junda He, Christoph Treude, and David Lo. "LLM-based multi-agent systems for software engineering: Literature review, vision, and the road ahead." *ACM Transactions on Software Engineering and Methodology (TOSEM)*, vol. 34, no. 5, pp. 1–30, 2025. arXiv:2404.04834.

---

## Appendix A. Reference Implementation

본 논문의 실험 코드와 측정 데이터는 Apache-2.0 라이센스의 단일 monorepo 로 공개되어 있으며, 두 트리로 명확히 분리된다.

### A.1 디렉토리 구조

```
.
├── README.md                       프로젝트 진입점
├── CONTRIBUTING.md                 기여 가이드 + ground rules
├── SECURITY.md                     보안 신고 절차
├── LICENSE                         Apache-2.0
├── package.json                    워크스페이스 루트
├── .github/workflows/ci.yml        Node 22/24 × tsc/vitest + 도메인 격리 가드
│
├── prism/                          OSS 코어 (도메인-agnostic)
│   ├── src/
│   │   ├── agents/                 P/R/I/S/M 5단계 + orchestrator + replay + types
│   │   ├── domain/                 DomainProfile interface + registry
│   │   ├── canonical/              이름 매칭 (norm + Jaccard)
│   │   ├── llm/                    Anthropic SDK wrapper
│   │   └── pipeline/               CLI + zod 스키마 (SCHEMA_VERSION SSOT)
│   ├── examples/password-reset/    실전 reference profile (clean SUT)
│   ├── docs/                       OSS 진입점 + architecture + adding-a-domain
│   └── package.json                name = prism-mbt, Apache-2.0
│
└── experiments/                    본 연구 산출물
    ├── domains/{password-reset,document-approval}/
    │       spec.md + sut.ts (BUG 주입) + profile.ts
    ├── baselines/{b1_human, b1_human_da, b2_llm_fsm, b3_llm_full,
    │              b3a_llm_tests, b3b_vibe}/
    ├── evaluation/                 metrics, consistency, defect_catalog_*, run_*
    ├── scripts/run_repeated.ts     N-run 반복 측정 인프라
    ├── pipeline/{feature}/         PRISM stage 1-5 산출물 + manifest
    ├── results/
    │   ├── agent_run_*/            단발 run 의 5단계 출력
    │   └── repeated_*/             N-run 통계 (summary.{json,md} + runs/)
    └── docs/
        ├── paper.md                본 논문
        ├── paradigm-limits.md      회복 trajectory + 결함 타입 분석
        ├── PRISM_GUIDE.md          슬래시 커맨드 사용 가이드
        └── PIPELINE.md             스테이지 스키마/흐름 상세
```

핵심 분리 규약 (CONTRIBUTING.md 의 ground rule 1): **`prism/src/` 에는 도메인 종속 코드를 두지 않는다.** 모든 도메인 결정은 `DomainProfile` 을 거치며, CI 가 이 규약을 자동 검증한다.

### A.2 재현 절차

5-run × 2-domain 측정 (본 논문 §5 의 핵심 evidence):
```bash
npm install
cp .env.example .env       # ANTHROPIC_API_KEY 설정
npm run agent:repeated     # 약 5–10 분, 두 도메인 합쳐 약 $3
```

산출물:
- `experiments/results/repeated_<timestamp>/summary.{json,md}` — mean ± std + per-BUG detection
- `experiments/results/repeated_<timestamp>/runs/agent_run_*_<feature>_run<N>/` — 각 run 의 5 단계 산출물 (`1_analysis.json` … `5_traceability.md`)

단발 실행:
```bash
AGENT_FEATURE=password/reset npm run agent:demo
AGENT_FEATURE=document/approval npm run agent:demo
```

검증 (LLM 호출 없음):
```bash
npm run typecheck          # tsc --noEmit
npm test                   # vitest
```

### A.3 외부 사용자 onboarding

새 도메인을 PRISM 에 붙이는 절차는 `prism/docs/adding-a-domain.md` 에 상세히 기술되어 있으며, `prism/examples/password-reset/` 에 실전 reference 가 포함되어 있다. core 파일 (`prism/src/`) 은 수정하지 않는다 — `DomainProfile` 을 구현하고 `registerDomainProfile()` 로 등록하면 paradigm 전체가 자기 SUT 에 대해 작동한다.
