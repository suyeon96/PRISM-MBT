# GOALS — §5/§6/§7 구체화 작업 단위

## M1 — 셋업 + Baseline1 (사람 reference)
- [ ] `package.json`, `tsconfig.json`, vitest 설정
- [ ] `spec/password_reset.md` — 자연어 요구사항 (의도된 ambiguity 4건 이상)
- [ ] `spec/ambiguity_keys.json` — ambiguity 정답지 (실험 채점용, B2/B3에는 비공개 컨셉)
- [ ] `sut/passwordReset.ts` — 구현체. 결함 3건 주입 (`// BUG-1`, `BUG-2`, `BUG-3`)
- [ ] `baseline1_human/machine.ts` — 사람이 쓴 reference FSM
- [ ] `baseline1_human/model.test.ts` — `@xstate/graph` 로 path 생성 → SUT 실행 → 검증
- [ ] `vitest run` 성공 + 결함이 탐지되는지 (= 일부 path 실패해야 함) 확인

## M2 — Baseline2 / Baseline3 + 지표
- [ ] `baseline2_llm_fsm/run.ts` — spec → LLM → XState machine JSON 출력
- [ ] `baseline3_llm_full/run.ts` — spec → LLM → FSM + 테스트 + 코드 출력
- [ ] `evaluation/metrics.ts` — 6개 지표 함수
  - model_completeness: |B*_states ∩ B1_states| / |B1_states|
  - transition_omission: 1 - |B*_transitions ∩ B1_transitions| / |B1_transitions|
  - ambiguity_detection: 발견된 ambiguity_key 수 / 정답지 수
  - test_coverage: B*_test가 커버한 B1_transitions / |B1_transitions|
  - defect_detection: B*_test가 잡아낸 BUG id 수 / |BUG_catalog|
  - human_correction_effort: levenshtein 기반 (B*_output → B1_output)
- [ ] `evaluation/run_experiments.ts` — B2/B3 x 5회 실행 + 통계
- [ ] `results/comparison.md` — 표 + 해석

## M3 — Agent 분리
- [ ] `agents/types.ts` — Agent 간 메시지 스키마 (zod)
- [ ] `agents/requirementAnalyzer.ts` — spec → 구조화된 요구사항 + ambiguity list
- [ ] `agents/fsmGenerator.ts` — 요구사항 → FSM 후보
- [ ] `agents/mbtGenerator.ts` — FSM → test paths
- [ ] `agents/testExecutor.ts` — paths + SUT → 실행 결과
- [ ] `agents/evidenceCollector.ts` — 모든 산출물 → traceability 보고서
- [ ] `agents/orchestrator.ts` — SagaLLM 스타일 compensation 1군데 (FSM 검증 실패시 재생성)
- [ ] `results/traceability.md` — 요구사항 ↔ 상태 ↔ 테스트 ↔ 코드 매핑
- [ ] `npm run agent:demo` — end-to-end 한 줄 실행
