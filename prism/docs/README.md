# PRISM

**P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix

A five-stage agent paradigm for turning natural-language requirements into
measurable evidence of code correctness. PRISM uses an FSM as the verifiable
intermediate representation between text and code:

1. **Parse (P)** — the spec is decomposed into structured requirements and ambiguities.
2. **Refine (R)** — those requirements are refined into an FSM, with a Validator + saga compensation loop.
3. **Integrate (I)** — algorithmic MBT path enumeration with guard-boundary expansion. No LLM call.
4. **Simulate (S)** — those paths are executed against the real System Under Test through a `DomainProfile` adapter.
5. **Matrix (M)** — a traceability matrix wires requirements ↔ FSM transitions ↔ test paths ↔ SUT defects into a single evidence document.

The LLM is used *only* for P and R. Every verification step (I, S, M) is deterministic.

## Why an FSM as the middle?

Most "LLM-assisted testing" pipelines hand-wave the link between requirements
and code. PRISM treats that link as a thing you can measure:

- Requirements ↔ FSM transitions (via `satisfies_requirements`)
- FSM transitions ↔ test paths (via `@xstate/graph` coverage + boundary expansion)
- Test paths ↔ SUT behavior (via the `DomainProfile` adapter)
- SUT mismatches ↔ defect catalog (via per-domain signature matchers)

The matrix at the end (`5_traceability.md`) ties all four edges together so
you can answer: *which spec item was checked by which test, and which injected
defect did it catch?*

## Measured results

On the two bundled domains (`password/reset`, `document/approval`), 5 runs each:

| Domain | Paths | Coverage | Pass rate | **Detection rate** |
|---|---|---|---|---|
| password/reset    | 22 ± 2 | 100% | 0.44 ± 0.06 | **1.00 ± 0.00** |
| document/approval | 30 ± 3 | 95%  | 0.57 ± 0.01 | **1.00 ± 0.00** |

All five injected defect types — cumulative threshold, time boundary,
single-step negative, Boolean policy invariant, and their combinations —
were caught on every run. See [`experiments/docs/paper.md`](../../experiments/docs/paper.md)
for the full study and [`experiments/docs/paradigm-limits.md`](../../experiments/docs/paradigm-limits.md)
for the paradigm's known working range.

## Installation

```bash
git clone <this repo>
cd <repo>
npm install
cp .env.example .env       # set ANTHROPIC_API_KEY
```

## Plug-in a domain

PRISM stays domain-agnostic by routing every domain-specific decision through a
**[`DomainProfile`](../src/domain/types.ts)** — the adapter from your SUT to PRISM's vocabulary.

```ts
import { registerDomainProfile } from "prism-mbt/domain/registry";

registerDomainProfile({
  feature: "checkout/payment",
  specPath: "./spec.md",
  knownEvents: new Set(["INIT", "CONFIRM", "DECLINE", "TIMEOUT"]),
  canonical: { states: { /* ... */ }, events: { /* ... */ } },
  runPathOnSUT(events) { /* drive your SUT */ },
  defectCatalog: [ /* known injected bugs */ ],
  hypothesizeDefect(events, expected, actual) { /* pattern → bug id */ },
  // optional but recommended:
  sutEventHints: "...",
  policyValues:  { MAX_RETRIES: 3, GRACE_PERIOD: 60 },
  counterEvents: { MAX_RETRIES: "DECLINE", GRACE_PERIOD: "TICK" },
});
```

See **[`adding-a-domain.md`](./adding-a-domain.md)** for the full guide and
**[`../examples/password-reset/`](../examples/password-reset)** for a worked example.

## Architecture

See **[`architecture.md`](./architecture.md)** for the data flow and the
contract between stages.

## License

Apache-2.0 — see [`../../LICENSE`](../../LICENSE).
