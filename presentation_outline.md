## 발표 Outline

1. 연구 동기
    - 25년 9월, 바이브코딩이 핫해지고 LLM이 본격적으로 소프트웨어 개발 판도를 바꾸던 시기.
        
        SE 3.0 을 연구하고자 시작
        
    - 초기 4개의 연구 후보를 잡음.
        1. Dynamic Context Management (대규모 코드베이스 및 변경이력을 압축/검색하여 에이전트에게 적시에 공급)
        2. Realiablity (추상적인 자연어 요구사항 → 코드 변환 정합성)
        3. 고수준 언어의 필요성 탐색
        4. Human-Agent Interaction (단순 채팅을 넘어 인간/Agent의 역할 분리 및 협업 인터페이스)
    - 불과 1년이 지났는데 정말 무지막지하게 빠르게 발전함.
        - OMC, Superpowers, Bmad-method
        - 올해는 하네스 엔지니어링 화두
    - 최종적으로 Realiablity에 집중하기로 함.
2. 연구 주제 및 문제 정의
    - 문제점: 자연어 요구사항은 모호하다
        - 코드는 실행 가능하지만 의도를 보장하지 않는다
        - 둘 사이에 검증 가능한 중간 표현이 필요하다
    - 핵심 질문:
        - 검증 가능한 중간 모델을 이용해 자연어 요구사항과 코드 사이의 신뢰를 측정할 수 있는가?
3. 어떻게 접근??
    - 이미 SE 분야에서는 오류/에러를 검증하고 Ground Truth가 발전해 왔었음.
        - 여기서 아이디어를 얻고 최대한 활용하자.
        - FSM/MBT가 그 후보가 될 수 있다
        - LLM은 자연어↔모델↔테스트↔코드 사이의 변환을 도와준다
        - 하지만 LLM을 믿는 것이 아니라, MBT로 생성한 테스트와 커버리지로 신뢰를 검증한다
    - 키워드
        - Formal specification
        - FSM / Statechart
        - Mode-based Testing
        - Test oracle problem
    - 기존 접근의 장점 및 한계
        - 장점: 명시성, 커버리지, 재현 가능성
        - 한계: 모델 작성 비용, 자연어 요구사항과의 간극
4. 방법론: FSM/MBT
    - FSM (검증 가능한 중간 표현)
        - FSM 개념 설명
            - 자연어 요구사항을 상태, 이벤트, 전이, 조건, 기대 결과로 구조화
        - FSM을 이용한 사전 연구 래퍼런스 소개 (스마트 컨트랙트 등)
        - FSM 장점 및 한계점
            - 장점: 모호한 요구사항을 검증 가능한 형태로 바꿈
            - 한계: 복잡한 데이터 조건, 예외 케이스, 병렬 상태, 비기능 요구사항 표현이 어려움
    - MBT (FSM을 실행 가능한 검증으로 확장)
        - MBT 개념 설명
        - FSM/State Model에서 test path 생성
        - 실험 후보 도구
            - GraphWalker
            - Xstate, @xtate/graph
5. 제안 접근법: LLM-assisted MBT for Requirement-Code Trust
    - Step
        1. 자연어 요구사항 입력
        2. LLM이 ambiguity 탐지
        3. LLM이 FSM 후보 생성
        4. Human review 또는 rule-based validation
        5. MBT로 테스트 경로 생성
        6. 테스트를 코드에 실행
        7. 요구사항-모델-테스트-코드 간 traceability 생성
6. **실험 결과 및 시사점**
    - Baseline 1: 사람이 직접 FSM/MBT 모델 작성 (가능성 확인)
        - “검증 가능한 중간 모델을 이용해 자연어 요구사항과 코드 사이의 신뢰를 측정할 수 있는가?” 라는 연구 목적에 있어서, FSM/MBT 모델이 중간 모델 역할로 적합한지 검증한 결과
    - Baseline2: LLM이 자연어 요구사항에서 FSM 생성
        - LLM이 FSM/MBT 모델을 생성하는데 있어서 비용을 얼마나 줄여주는가
    - Baseline3: 최종 테스트 및 코드 작성, 품질
        - LLM을 이용해 FSM/MBT 모델을 생성하고 이어서 테스트 path까지 작성했을 때, 실제로 모델과 테스트의 품질이 정확한가. 자연어 요구사항과 테스트(코드)와의 품질을 측정 가능한가?
    - 비교 기준:
        - 모델 완성도
        - transition 누락률
        - ambiguity detection
        - generated test coverage
        - defect detection capability
        - human correction effort
7. Agent화
    - 아래 구현 필요 (주말 예정)
        - Requirement Analyzer Agent
        - FSM Generator Agent
        - MBT/Test Path Generator Agent
        - Test Executor Agen
        - Evidence/Traceability Agent
    - 기존 AI Coding Tool과의 통합? (Claude Code, Codex 등)
    - SagaLLM flow 참고하기
8. 연구 Contribution 정리
    1. 자연어 요구사항과 코드 사이의 신뢰 문제를 FSM/MBT 기반 검증 문제로 재정의
    2. LLM을 활용해 자연어 요구사항에서 FSM 후보와 테스트 경로를 생성하는 workflow 제안
    3. 생성 코드의 정합성을 pass/fail뿐 아니라 coverage, traceability, ambiguity report로 평가하는 프레임워크 제안
    4. 향후 SE 3.0 Agent workflow에 통합 가능한 검증 Agent 구조 제안
9. 마무리 및 향후 연구 계획
    - FSM에서 Statechart/EFSM으로 확장
    - 비기능 요구사항 검증
    - 요구사항 ambiguity taxonomy 정리
    - LLM-generated model의 품질 평가 기준
    - SE 3.0 agent workflow와의 통합