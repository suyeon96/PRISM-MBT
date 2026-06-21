# PRISM Repeated Measurement

> N=5 runs per feature × 1 features.
> Model: claude-opus-4-7.
> Generated: 2026-06-21T13:24:25.352Z

## Aggregate (mean ± std over successful runs)

| feature | n_ok | attempts | paths | coverage | pass_rate | detection_rate | cost_usd |
|---|---|---|---|---|---|---|---|
| password/reset | 5/5 | 1.00 ± 0.00 | 14.60 ± 0.89 | 1.00 ± 0.00 | 0.58 ± 0.01 | 0.87 ± 0.18 | $0.3101 |

## Per-BUG detection (out of N runs)


### `password/reset` (n_ok=5/5)

| BUG | description | caught_runs | rate |
|---|---|---|---|
| BUG-1 | 토큰 만료 검증 누락. TTL이 지난 토큰도 valid 로 받아준다. | 3 | 3/5 = 60% |
| BUG-2 | 실패 임계값이 잘못됨 (5 대신 99). 5회 실패 시 locked 로 가야 하나 requested 유지. | 5 | 5/5 = 100% |
| BUG-3 | 비밀번호 정책에서 대문자 포함 규칙 검증 누락. | 5 | 5/5 = 100% |

## Raw per-run


### `password/reset`

| run | ok | attempts | paths | coverage | pass | defects | cost | elapsed_s |
|---|---|---|---|---|---|---|---|---|
| 1 | ✓ | 1 | 15 | 1.00 | 0.60 | BUG-2,BUG-1,BUG-3 | $0.2995 | 40.2 |
| 2 | ✓ | 1 | 14 | 1.00 | 0.57 | BUG-2,BUG-1,BUG-3 | $0.3067 | 40.6 |
| 3 | ✓ | 1 | 14 | 1.00 | 0.57 | BUG-2,BUG-3 | $0.3272 | 43.9 |
| 4 | ✓ | 1 | 14 | 1.00 | 0.57 | BUG-2,BUG-1,BUG-3 | $0.2794 | 40.7 |
| 5 | ✓ | 1 | 16 | 1.00 | 0.56 | BUG-2,BUG-3 | $0.3376 | 45.3 |