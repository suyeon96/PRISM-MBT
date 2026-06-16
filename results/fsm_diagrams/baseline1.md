# Baseline1 — Reference FSM (사람 작성)

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> requested: REQUEST_RESET
    requested --> resetting: SUBMIT_TOKEN_VALID
    requested --> requested: SUBMIT_TOKEN_INVALID\n[failCount+1 < 5]
    requested --> locked: SUBMIT_TOKEN_INVALID\n[failCount+1 >= 5]
    requested --> idle: SUBMIT_TOKEN_EXPIRED
    requested --> requested: REQUEST_RESET (refresh)
    resetting --> done: SUBMIT_PASSWORD_VALID
    resetting --> resetting: SUBMIT_PASSWORD_INVALID
    resetting --> requested: REQUEST_RESET (R8 invalidate)
    locked --> idle: LOCK_TIMEOUT
    done --> [*]
```

## 정책 결정 (사람이 해소한 ambiguity)

| AMB-id | 결정 |
|---|---|
| AMB-1 (TTL) | 15분 |
| AMB-2 (MAX_FAIL) | 5회 |
| AMB-3 (LOCK 시간) | 30분 |
| AMB-4 (비번 정책) | 길이 ≥ 8 ∧ 숫자 ∧ 대문자 |
| AMB-5 (없는 이메일) | 조용히 success (사용자 열거 방지) |
| AMB-6 (resetting 중 신규 요청) | 진행중 무효화 → requested 복귀 |
