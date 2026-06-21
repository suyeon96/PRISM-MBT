# PRISM Repeated Measurement

> N=5 runs per feature × 2 features.
> Model: claude-opus-4-7.
> Generated: 2026-06-21T13:12:00.124Z

## Aggregate (mean ± std over successful runs)

| feature | n_ok | attempts | paths | coverage | pass_rate | detection_rate | cost_usd |
|---|---|---|---|---|---|---|---|
| password/reset | 5/5 | 1.00 ± 0.00 | 22.20 ± 2.28 | 1.00 ± 0.00 | 0.44 ± 0.06 | 0.53 ± 0.18 | $0.3251 |
| document/approval | 5/5 | 1.00 ± 0.00 | 29.80 ± 2.68 | 0.95 ± 0.04 | 0.57 ± 0.01 | 1.00 ± 0.00 | $0.2681 |

## Per-BUG detection (out of N runs)


### `password/reset` (n_ok=5/5)

| BUG | description | caught_runs | rate |
|---|---|---|---|
| BUG-1 | 토큰 만료 검증 누락. TTL이 지난 토큰도 valid 로 받아준다. | 3 | 3/5 = 60% |
| BUG-2 | 실패 임계값이 잘못됨 (5 대신 99). 5회 실패 시 locked 로 가야 하나 requested 유지. | 5 | 5/5 = 100% |
| BUG-3 | 비밀번호 정책에서 대문자 포함 규칙 검증 누락. | 0 | 0/5 = 0% |

### `document/approval` (n_ok=5/5)

| BUG | description | caught_runs | rate |
|---|---|---|---|
| BUG-A1 | MAX_REJECTS 가 99 (정책 3). 3회 반려 후 managerReview 가야 하나 draft 유지. | 5 | 5/5 = 100% |
| BUG-A2 | PUBLISH 시 deadline 검증 누락. 만료된 pendingPublish 도 publish 됨. | 5 | 5/5 = 100% |

## Raw per-run


### `password/reset`

| run | ok | attempts | paths | coverage | pass | defects | cost | elapsed_s |
|---|---|---|---|---|---|---|---|---|
| 1 | ✓ | 1 | 22 | 1.00 | 0.36 | BUG-2,BUG-1 | $0.2809 | 35.8 |
| 2 | ✓ | 1 | 25 | 1.00 | 0.40 | BUG-2 | $0.3510 | 44.9 |
| 3 | ✓ | 1 | 20 | 1.00 | 0.50 | BUG-2 | $0.3174 | 43.9 |
| 4 | ✓ | 1 | 24 | 1.00 | 0.46 | BUG-1,BUG-2 | $0.3410 | 46.4 |
| 5 | ✓ | 1 | 20 | 1.00 | 0.50 | BUG-2,BUG-1 | $0.3354 | 45.4 |

### `document/approval`

| run | ok | attempts | paths | coverage | pass | defects | cost | elapsed_s |
|---|---|---|---|---|---|---|---|---|
| 1 | ✓ | 1 | 31 | 1.00 | 0.55 | BUG-A1,BUG-A2 | $0.2807 | 35.0 |
| 2 | ✓ | 1 | 28 | 0.92 | 0.57 | BUG-A1,BUG-A2 | $0.2547 | 32.9 |
| 3 | ✓ | 1 | 34 | 1.00 | 0.59 | BUG-A1,BUG-A2 | $0.2902 | 37.9 |
| 4 | ✓ | 1 | 28 | 0.92 | 0.57 | BUG-A1,BUG-A2 | $0.2369 | 59.9 |
| 5 | ✓ | 1 | 28 | 0.92 | 0.57 | BUG-A1,BUG-A2 | $0.2782 | 34.9 |