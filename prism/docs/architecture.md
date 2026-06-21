# Architecture

PRISM is a 5-stage pipeline. Each stage has a typed input and output;
data flows forward only. The contract is enforced by zod schemas defined in
[`prism/src/agents/types.ts`](../src/agents/types.ts).

## Data flow

```
   ┌──────────────────────────────┐
   │  spec.md   (natural language) │
   └────────────────┬─────────────┘
                    │
   ┌────────────────▼─────────────┐   1_analysis.json
P  │  Parse  (requirementAnalyzer) │   SpecAnalysisZ
   └────────────────┬─────────────┘
                    │
   ┌────────────────▼─────────────┐   2_fsm.json
R  │  Refine  (fsmGenerator + saga)│   FSMCandidateZ
   └────────────────┬─────────────┘
                    │
   ┌────────────────▼─────────────┐   3_test_plan.json
I  │  Integrate (mbtGenerator)     │   TestPlanZ
   │  algorithmic, no LLM          │
   └────────────────┬─────────────┘
                    │
   ┌────────────────▼─────────────┐   4_execution.json
S  │  Simulate (testExecutor)      │   ExecutionReportZ
   │  uses DomainProfile           │
   └────────────────┬─────────────┘
                    │
   ┌────────────────▼─────────────┐   5_traceability.md
M  │  Matrix (evidenceCollector)   │   markdown
   │  uses DomainProfile           │
   └──────────────────────────────┘
```

## Stages

| Stage | Code | Domain-aware? | LLM? |
|---|---|---|---|
| **P** Parse | `prism/src/agents/parse.ts` | No | Yes |
| **R** Refine | `prism/src/agents/refine.ts` | No | Yes |
| **I** Integrate | `prism/src/agents/integrate.ts` | No | No (algorithmic) |
| **S** Simulate | `prism/src/agents/simulate.ts` | **Yes** (via DomainProfile) | No |
| **M** Matrix | `prism/src/agents/matrix.ts` | **Yes** (via DomainProfile) | No |

## Domain isolation

The two domain-aware stages (Simulate, Matrix) do not import any domain code
directly. They look up a `DomainProfile` via `getDomainProfile(feature)` at
run time. Adding a new domain is therefore a strictly additive operation:
write a new profile, register it, run with `feature: "your/domain"`.

See [`adding-a-domain.md`](./adding-a-domain.md) for the profile contract.

## Vocabulary safety

`canonical/base.ts` matches LLM-generated names against per-domain alias
tables in three stages: normalized exact → substring → token Jaccard. If a
name still can't be mapped, it's preserved verbatim and surfaced as
`dropped_events` in the `ExecutionResult` — so vocabulary mismatches are
visible as evidence rather than silently hidden.

## What lives outside `prism/`

The [`experiments/`](../../experiments) tree contains the research artifacts:
two domains, six baselines, evaluation metrics, and the study's paper. None of
it is required by PRISM itself; it serves only as a working example of the
paradigm applied to two real domains.

## Known limits

PRISM does not catch every class of defect. Two domains have been measured
end-to-end and the paradigm's working range — what it handles, and what
requires additional design — is documented in
[`experiments/docs/paradigm-limits.md`](../../experiments/docs/paradigm-limits.md).
Read this before applying PRISM to a new domain.
