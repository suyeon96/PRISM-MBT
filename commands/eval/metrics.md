# /fdd:eval:metrics — Compute § 6 Six Metrics vs B1

> `pipeline/{feature}/` 산출물을 B1 (사람 baseline) 과 비교해 § 6 의 6개 지표를 계산합니다.
> **password-reset 도메인 한정** — `evaluation/metrics.ts` 의 B1 이 `passwordResetMachine` 으로 하드코딩되어 있습니다.
> 다른 도메인의 feature 에 실행하면 normalize 가 어긋나 의미 없는 값이 나옵니다.

## Input

`$ARGUMENTS` — (선택) feature key. 생략 시 대화형 선택.

Examples:
```
/fdd:eval:metrics                                     # 대화형
/fdd:eval:metrics trial/password/reset                # feature key
/fdd:eval:metrics --append results/comparison.md      # 표 행 추가
```

---

## Steps

### Step 1: Resolve Feature

`/fdd:eval:traceability` Step 1 과 동일. `pipeline/` 디렉토리 스캔 → 대화형 선택 또는 인자 파싱.

### Step 2: Verify Prerequisites

다음 파일이 모두 필요하다:
- `pipeline/{feature}/1_analysis.json`
- `pipeline/{feature}/2_fsm.json`
- `pipeline/{feature}/3_test_plan.json`

stage 4 (execution) 와 5 (traceability) 는 **불필요** — 6 지표는 모두 spec/FSM/test 만 사용해 B1 과 비교하기 때문 (defect_detection 은 metrics.ts 내부에서 SUT 를 직접 실행).

누락 시 어느 stage 가 빠졌는지 표로 안내 후 중단.

### Step 3: Domain Check (경고)

`2_fsm.json` 의 `events` 가 password-reset canonical event set 과 교집합이 거의 없으면 경고:

```
⚠ 이 feature 의 event 집합이 password-reset baseline 과 거의 일치하지 않습니다.
  baseline events: REQUEST_RESET, SUBMIT_TOKEN_*, SUBMIT_PASSWORD_*, LOCK_TIMEOUT
  feature events:  {...}

이 경우 1, 2, 4, 5, 6 지표는 의미 없는 값이 됩니다 (B1 과 비교 불가).
계속 진행하시겠습니까? (y/n)
```

`y` 가 아니면 중단.

### Step 4: Run Metrics

```bash
echo '{"feature":"<feature-key>"}' | npx tsx scripts/pipeline/cli.ts metrics
```

CLI 가 내부적으로:
1. `pipeline/{feature}/{1_analysis,2_fsm,3_test_plan}.json` 로드
2. pipeline 산출물을 `B3Output` shape 으로 어댑팅:
   - `states`, `events`, `transitions` ← `2_fsm.json` (FDD 메타 drop)
   - `ambiguities` ← `1_analysis.json`
   - `test_paths` ← `3_test_plan.json.paths.map({id, events, expected_final_state})`
3. `evaluation/metrics.ts` 6 함수 호출 — B1 = `passwordResetMachine` 와 비교:
   - `modelCompleteness(FSMSig)` — 1. 상태 집합 jaccard
   - `transitionOmission(FSMSig)` — 2. 전이 누락률 (1 - jaccard)
   - `ambiguityDetection({ambiguities})` — 3. `spec/ambiguity_keys.json` 정답지 hit rate
   - `testCoverage(B3Output)` — 4. test_paths 가 B1 transition 을 커버한 비율
   - `defectDetection(B3Output)` — 5. test_paths 를 SUT 에 실행 → BUG 탐지율
   - `humanCorrectionEffort(FSMSig)` — 6. 정규화된 levenshtein 거리 (작을수록 사람 수정 적음)

stdout JSON:
```jsonc
{
  "feature": "...",
  "baseline": "B1 / password-reset",
  "metrics": {
    "1_model_completeness":      { "value": 0..1 },
    "2_transition_omission":     { "value": 0..1 },
    "3_ambiguity_detection":     { "value": 0..1, "matched": [...], "missed": [...] },
    "4_test_coverage":           { "value": 0..1, "covered": <n>, "uncovered": <n> },
    "5_defect_detection":        { "value": 0..1, "detected": ["BUG-1", ...] },
    "6_human_correction_effort": { "value": 0..1 }
  }
}
```

### Step 5: Print Table

CLI JSON 을 사람 읽기 좋은 표로 변환:

```
§ 6 Metrics — feature: {feature}, baseline: B1 (password-reset)

  Metric                          Value   Notes
  ──────────────────────────────  ──────  ────────────────────────────
  1. Model completeness            0.92   states ∩ B1 / B1
  2. Transition omission           0.15   1 - transitions ∩ B1 / B1
  3. Ambiguity detection           0.73   {matched}/{matched+missed}
     matched: AMB-1, AMB-3, AMB-7
     missed:  AMB-2, AMB-5
  4. Test coverage                 0.86   {covered}/{covered+uncovered}
  5. Defect detection              0.67   2/3 — BUG-1, BUG-3
  6. Human correction effort       0.21   normalized levenshtein
```

### Step 6: (Optional) Append to `results/comparison.md`

`--append <path>` 가 인자에 있으면 해당 markdown 의 비교표 끝에 행을 추가한다.

행 포맷 (5 비교군 표와 동일):
```
| baseline4_fdd_commands | {feature} | {m1} | {m2} | {m3.value} | {m4.value} | {m5.value} | {m6} |
```

추가 위치: `comparison.md` 에서 마지막 `| baseline*` 행 다음. 표 헤더는 건드리지 않음.

---

## Output

stdout 표시: 6 지표 표 (Step 5)
파일: `--append` 지정 시 `results/comparison.md` 끝에 한 행 추가
**pipeline 디렉토리에는 산출물을 떨어뜨리지 않는다** — metrics 는 비교 결과지 evidence 의 일부가 아니다 (evidence 는 5_traceability.md 만)

---

## Constraints

- B1 baseline 은 `evaluation/metrics.ts` 의 `passwordResetMachine` 으로 고정 — password-reset 외 도메인에서는 의미 없음
- 1-2, 4-6 지표는 event/state 이름이 B1 canonical set 과 일치하지 않으면 0 또는 1 로 saturate — 도메인 mismatch 신호
- 3 지표 (ambiguity) 는 `spec/ambiguity_keys.json` 정답지 의존 — 다른 도메인에는 별도 키 파일이 있어야 함
- 5 지표 (defect) 는 SUT (`sut/passwordReset_clean.ts`) 를 직접 실행 — password-reset 외 feature 의 events 는 `isKnownPREvent` 필터에서 모두 drop 되어 `0/3` 으로 떨어짐
- 이 커맨드는 **연구 비교 전용** — production FDD 워크플로우에는 불필요. `/fdd:eval:traceability` 만 일반 사용
- LLM 호출 없음. algorithmic.
- `results/comparison.md` 의 표 헤더는 절대 수정하지 않는다 — 5 비교군 + baseline4 행만 추가
