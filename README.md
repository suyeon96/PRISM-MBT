# PRISM — Requirement-Code Trust via FSM/MBT

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-22%2B-brightgreen.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/typescript-5%2B-3178c6.svg)](https://www.typescriptlang.org)

**PRISM** is a 5-stage agent paradigm (**P**arse · **R**efine · **I**ntegrate · **S**imulate · **M**atrix) that turns natural-language requirements into measurable evidence of code correctness. PRISM uses an FSM as the verifiable intermediate representation between text and code, lets LLMs do only what they are good at (parsing prose), and keeps verification on deterministic software-engineering ground (model-based testing, traceability).

In our two-domain measurement, PRISM caught **25 / 25 injected defects across 5 runs × 2 domains** (detection rate 1.00 ± 0.00) — compared to **0.27** for LLM-direct code generation on the same defects. See [`experiments/docs/paper.md`](./experiments/docs/paper.md) for the full study.

---

## Repository layout

This repository contains two cleanly separated trees:

| Directory | What it is | Audience |
|---|---|---|
| [`prism/`](./prism) | **PRISM core** — domain-agnostic library, Apache-2.0. | OSS users plugging PRISM into their own SUT |
| [`experiments/`](./experiments) | The research that produced PRISM — two domains, six baselines, evaluation metrics, the paper. | Reviewers of the underlying study |

```
prism/                          OSS core (domain-agnostic)
├── src/
│   ├── agents/                 PRISM 5 stages: parse, refine, integrate, simulate, matrix
│   ├── domain/                 DomainProfile interface + registry
│   ├── canonical/              name-matching primitives
│   ├── llm/                    Anthropic SDK wrapper
│   └── pipeline/               CLI + zod schemas
├── examples/                   Reference DomainProfile implementations
└── docs/                       README, architecture, adding-a-domain guide

experiments/                    Research artifacts
├── baselines/                  Six baselines (b1_human, b2_llm_fsm, b3_*, b3b_vibe)
├── domains/                    spec + SUT + DomainProfile per domain
├── evaluation/                 Metrics, consistency, run scripts
├── pipeline/                   Per-feature stage artifacts
├── results/                    Aggregated comparisons + N-run measurements
├── scripts/                    run_repeated.ts and friends
└── docs/                       paper.md, paradigm-limits.md, PIPELINE.md, etc.
```

---

## Quick start

### Prerequisites
- Node 22 LTS (or compatible)
- An Anthropic API key

### Setup
```bash
git clone <this repo>
cd <repo>
npm install
cp .env.example .env       # fill in ANTHROPIC_API_KEY
npm test                    # vitest, baseline integrity check
```

### Run the agent on the bundled domain
```bash
AGENT_FEATURE=password/reset npm run agent:demo
```

Artifacts (1_analysis.json … 5_traceability.md) land in `experiments/results/agent_run_<timestamp>/`.

### Reproduce the 5-run measurement
```bash
npm run agent:repeated      # 5 runs × 2 domains
```

Summary lands in `experiments/results/repeated_<timestamp>/summary.md`.

---

## Plugging PRISM into your own domain

1. Read [`prism/docs/adding-a-domain.md`](./prism/docs/adding-a-domain.md).
2. Copy [`prism/examples/password-reset/`](./prism/examples/password-reset) as a template.
3. Implement your `DomainProfile`, register it, and run the orchestrator with `AGENT_FEATURE=<your/feature>`.

No code in `prism/src/` needs to change.

---

## Documentation

- **OSS entry point** — [`prism/docs/README.md`](./prism/docs/README.md)
- **Architecture** — [`prism/docs/architecture.md`](./prism/docs/architecture.md)
- **Adding a domain** — [`prism/docs/adding-a-domain.md`](./prism/docs/adding-a-domain.md)
- **Research paper** — [`experiments/docs/paper.md`](./experiments/docs/paper.md)
- **Paradigm working range** — [`experiments/docs/paradigm-limits.md`](./experiments/docs/paradigm-limits.md)
- **Contributing** — [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Changelog** — [`CHANGELOG.md`](./CHANGELOG.md)

---

## License

Apache-2.0 — see [`LICENSE`](./LICENSE).
