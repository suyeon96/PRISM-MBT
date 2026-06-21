# Changelog

All notable changes to this project will be documented here. This project
adheres to [Semantic Versioning](https://semver.org/) and the
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.

The pre-1.0 phases below are research-driven — each "Phase" corresponds to a
measured paradigm checkpoint with its own evidence under
`experiments/results/`. See [`experiments/docs/paradigm-limits.md`](./experiments/docs/paradigm-limits.md)
for the full trajectory.

---

## [Unreleased]

### Planned
- 3rd domain evaluation (transferability beyond two domains).
- LLM-side L3 mitigation (auto-extracting `policyValues` / `counterEvents`
  from the spec).
- Validator's full SUT-event coverage check (a more principled alternative
  to the relaxed BUG-1 signature).
- Statechart / Extended FSM support for hierarchical and parallel states.

---

## [0.1.0] — Initial public release

First public release. PRISM achieves 5-run × 2-domain × 5-defect = **25/25
detection (1.00 ± 0.00)** with a fully domain-pluggable architecture.

### Added — core (`prism/`)
- 5-stage paradigm: Parse → Refine → Integrate → Simulate → Matrix.
  Only P and R call an LLM; I, S, M are deterministic.
- `DomainProfile` interface (`prism/src/domain/types.ts`) — every
  domain-specific decision (canonical aliases, SUT adapter, defect catalog,
  hypothesizer, `sutEventHints`, `policyValues`, `counterEvents`) lives in
  one object. Core never imports a domain directly.
- `registerDomainProfile()` + lookup registry.
- Saga compensation in Refine: a validator that catches FSM defects (orphan
  state, declared-but-unused event, unreachable transition) and feeds the
  reason back into the LLM prompt for one retry.
- Sibling-cycle boundary path expansion in Integrate. Reads integer thresholds
  from `guard` text (directly or via `DomainProfile.policyValues`) and emits
  the two boundary paths (`N−1` and `N`) using a cycle through the sibling
  transition's target. Resolves cumulative-counter defects (BUG-2, BUG-A1).
- Counter-event self-loop cycles. When a guard variable maps to a
  counter event (e.g. `publishDeadline → TICK`) and that event has a
  self-loop on the transition's source, the boundary path uses that
  loop. Resolves time-boundary defects (BUG-A2).
- Canonical name matcher (`prism/src/canonical/base.ts`): three-stage match
  — normalized exact → substring → token Jaccard ≥ 0.45 — driven by
  per-domain alias tables.
- Vocabulary-mismatch safety: events outside `knownEvents` are surfaced as
  `ExecutionResult.dropped_events` instead of being silently dropped.
- Library-mode orchestrator: `runOrchestrator({ feature, model, runLabel,
  silent })` for batch / repeated measurement. Saga retry failure throws so
  the caller can record it per-run.
- Worked reference example: `prism/examples/password-reset/` with `spec.md`,
  clean `sut.ts`, full-field `profile.ts`, and a field-by-field README.

### Added — research surface (`experiments/`)
- Two domains: `password/reset` (5 states · 7 events) and
  `document/approval` (6 states · 8 events). Each with `spec.md`, a
  defect-injected `sut.ts`, and a `DomainProfile`.
- Five injected defects covering five trigger types: cumulative threshold
  (BUG-2, BUG-A1), time boundary (BUG-A2), single-step negative (BUG-1),
  Boolean policy invariant (BUG-3).
- Six baselines: `b1_human`, `b1_human_da`, `b2_llm_fsm`, `b3_llm_full`,
  `b3a_llm_tests`, `b3b_vibe`.
- N-run measurement infrastructure (`experiments/scripts/run_repeated.ts`,
  `npm run agent:repeated`). Default 5 × 2 domains. Outputs
  `experiments/results/repeated_<ts>/summary.{json,md}` with per-BUG
  detection breakdown.
- Research paper draft (`experiments/docs/paper.md`).
- Recovery trajectory analysis (`experiments/docs/paradigm-limits.md`).

### Added — OSS surface
- Apache-2.0 LICENSE.
- `README.md` with measured results up front, plug-in path, and doc index.
- `CONTRIBUTING.md` with ground rules (no domain code in `prism/src/`, no
  LLM in I/S/M, 5-run default).
- `SECURITY.md` with private reporting via GitHub security advisories.
- GitHub Actions CI (`.github/workflows/ci.yml`):
  - Node 22 / 24 matrix.
  - `npm run typecheck` + `npm test`.
  - **Domain-isolation guard** that fails CI if `prism/src/` reaches into
    `experiments/domains/` outside the documented side-effect imports.
- `prism/.npmignore` so a future `npm publish` from `prism/` ships only the
  OSS surface.

### Measured

| Metric | password/reset (5-run) | document/approval (5-run) |
|---|---|---|
| Paths generated | 22 ± 2 | 30 ± 3 |
| Transition coverage | 100% | 95% |
| Pass rate | 0.44 ± 0.06 | 0.57 ± 0.01 |
| **Detection rate** | **1.00 ± 0.00** | **1.00 ± 0.00** |
| Cost / run (Opus 4.7) | $0.30 | $0.27 |

Detailed evidence: `experiments/results/repeated_2026-06-21T13-26-41-610Z/`
(password-reset) and `experiments/results/repeated_2026-06-21T13-05-03-156Z/`
(both domains, baseline measurement before Phase 12 hardening of
password-reset).

### Pre-release internal phases
Internal development phases that led to v0.1.0 are recorded in commit history
and summarized in `experiments/docs/paradigm-limits.md`:

| Phase | Theme |
|:-:|---|
| 0–6 | Repo split into `prism/` (OSS core) and `experiments/` (research) |
| 7 | `sutEventHints` wired into Refine prompts |
| 8 | Profile coverage fixes + state-alias hardening |
| 9 | Sibling-cycle boundary expansion (L1 resolved — cumulative-counter defects) |
| 10 | `policyValues` + `counterEvents` + smarter TICK mapping (L2 resolved — time-boundary defects) |
| 11 | 5-run measurement infrastructure; surfaced L4 (Boolean policy invariant) and BUG-1 instability |
| 12 | Multi-line `sutEventHints` + signature relax — both 5-run aggregates reach 1.00 ± 0.00 |
| 13 | Paper draft + verified references + 5 Mermaid figures |
| 14 | OSS finalization (LICENSE / README / CONTRIBUTING / SECURITY / CI / worked example) |
