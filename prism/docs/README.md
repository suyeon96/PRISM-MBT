# PRISM

**P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix

A five-stage paradigm for turning natural-language requirements into measurable
evidence of code correctness. PRISM uses an FSM as the verifiable intermediate
representation between text and code: the spec is parsed into structured
requirements (P), refined into an FSM (R), integrated into algorithmic test
paths (I), simulated against the real System Under Test (S), and finally
collected into a traceability matrix (M).

## Why FSM as the middle?

Most "LLM-assisted testing" pipelines hand-wave the link between requirements
and code. PRISM treats that link as a thing you can measure:

- Requirements ↔ FSM transitions (via `satisfies_requirements`)
- FSM transitions ↔ test paths (via `@xstate/graph` coverage)
- Test paths ↔ SUT behavior (via DomainProfile adapter)
- SUT mismatches ↔ defect catalog (via per-domain signature matchers)

The matrix at the end (`5_traceability.md`) ties all four edges together so
you can answer: "which spec item was checked by which test, and which injected
defect did it catch?"

## Installation

```bash
git clone <this-repo>
cd <repo>
npm install
cp .env.example .env  # set ANTHROPIC_API_KEY
```

## Plugging in a domain

PRISM stays domain-agnostic by routing every domain-specific decision through a
**[`DomainProfile`](../src/domain/types.ts)** — the adapter from your SUT to
PRISM's vocabulary.

```ts
import { registerDomainProfile } from "prism/src/domain/registry.ts";

registerDomainProfile({
  feature: "checkout/payment",
  knownEvents: new Set(["INIT", "CONFIRM", "DECLINE", ...]),
  canonical: { states: {...}, events: {...} },
  runPathOnSUT(events) { /* drive your SUT */ },
  defectCatalog: [/* known injected bugs */],
  hypothesizeDefect(events, expected, actual) { /* pattern → bug id */ },
});
```

See **[`adding-a-domain.md`](./adding-a-domain.md)** for the full guide and
**[`../examples/password-reset/`](../examples/password-reset)** for a worked
example.

## Architecture

See **[`architecture.md`](./architecture.md)** for the data flow and the
contract between stages.

## License

Apache-2.0.
