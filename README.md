# MBT Project

This repository contains two related but separable things:

| Directory | What it is | Audience |
|---|---|---|
| [`prism/`](./prism) | **PRISM** — an open-source paradigm for grounding natural-language requirements in measurable evidence through FSM + Model-Based Testing. Apache-2.0. | Anyone wanting to plug PRISM into their own domain |
| [`experiments/`](./experiments) | The research artifacts behind PRISM — two domains (password reset, document approval), 6 baselines, evaluation metrics, presentation. | Reviewers of the underlying research |

If you're here for the OSS, start at **[`prism/docs/README.md`](./prism/docs/README.md)**.

If you're here for the research, start at **[`experiments/docs/GOALS.md`](./experiments/docs/GOALS.md)**.

## Layout

```
prism/                  — OSS core (domain-agnostic)
├── src/
│   ├── agents/         — PRISM 5 stages: parse, refine, integrate, simulate, matrix
│   ├── domain/         — DomainProfile interface + registry
│   ├── canonical/      — name-matching primitives
│   ├── llm/            — Anthropic SDK wrapper
│   └── pipeline/       — CLI + schema
├── examples/           — Reference DomainProfile implementations
└── docs/               — Architecture, "adding a domain", paradigm overview

experiments/            — Research artifacts
├── baselines/          — Six baselines (b1_human, b2_llm_fsm, b3_*, b3b_vibe)
├── domains/            — Spec + SUT + DomainProfile for each domain
├── evaluation/         — Metrics, consistency, run scripts
├── pipeline/           — Stage-by-stage run artifacts
├── results/            — Aggregated comparisons
├── presentation/       — Slides
└── docs/               — CLAUDE.md, GOALS.md, PIPELINE.md, PRISM_GUIDE.md
```

## Quick start (development)

```bash
npm install
cp .env.example .env  # add your ANTHROPIC_API_KEY
npm test
```

## License

Apache-2.0 — see [`LICENSE`](./LICENSE).
