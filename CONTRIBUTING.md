# Contributing to PRISM

Thanks for your interest. PRISM aims to be a small, focused paradigm for
grounding natural-language requirements in measurable evidence. Contributions
that sharpen that focus are very welcome.

This document is short on purpose. If anything below is unclear, open an issue.

## What we look for

| Kind | Welcome? | Notes |
|---|---|---|
| Bug fix in `prism/src/` (core) | ✅ | With a regression test in `prism/tests/` (or a justification why one is impractical). |
| New `DomainProfile` example | ✅ | Add to `prism/examples/`; keep the SUT minimal and well-commented. |
| Documentation fixes / clarifications | ✅ | Including `prism/docs/adding-a-domain.md`. |
| New paradigm-level feature (e.g. a new boundary expansion strategy) | ✅ | Open an issue first to align on the design — see "Design discussions" below. |
| Changes in `experiments/` | ⚠ | This tree is the study's frozen evidence. PRs should preserve historical results and only add new measurements with a fresh `repeated_<ts>/`. |
| Anything coupling `prism/src/` to a specific domain | ❌ | Domain logic always belongs in a `DomainProfile`, not in core. |

## Ground rules

1. **No domain code in `prism/src/`.** Every domain decision flows through a `DomainProfile`. If you find yourself reaching for a hard-coded event name or guard variable in core, stop and reconsider.
2. **Algorithmic stages (I, S, M) stay LLM-free.** Don't introduce LLM calls into Integrate, Simulate, or Matrix. This is what makes PRISM's verification reproducible.
3. **5-run is the default for any new measurement claim.** Single-run results can mislead — see `experiments/docs/paradigm-limits.md` §5 for the cautionary tale.
4. **Schema changes need a version bump.** `prism/src/pipeline/schema.ts` is the SSOT; bump `SCHEMA_VERSION` when changing any stage's output shape.

## Development workflow

```bash
git clone <repo>
cd <repo>
npm install
cp .env.example .env       # set ANTHROPIC_API_KEY (required for agent runs)

# fast feedback loop
npm test                    # vitest
npm run typecheck           # tsc --noEmit

# integration runs (incur Anthropic API cost)
AGENT_FEATURE=password/reset npm run agent:demo
npm run agent:repeated      # 5 × 2 domains
```

Run `npm test` and `npm run typecheck` before opening a PR. CI runs both.

## Adding a `DomainProfile` example

1. Create `prism/examples/<your-domain>/` with `spec.md`, `sut.ts`, `profile.ts`, and a short `README.md`.
2. Keep the SUT under ~200 lines and commented as a teaching artifact.
3. Inject 2–4 representative defects across at least two of: cumulative threshold, time boundary, single-step negative, Boolean policy invariant.
4. Document what each defect demonstrates.

Examples should be self-contained: importing a single profile module should register the domain with the registry, and the orchestrator should run with `AGENT_FEATURE=<your-domain> npm run agent:demo`.

## Design discussions

For non-trivial changes (new paradigm stage, new boundary strategy, alternative validator pattern), open an issue titled `RFC: <topic>` with:

- the problem you're trying to solve,
- the smallest concrete example that exposes it,
- the proposed change,
- one or two alternatives you considered.

This keeps the review focused on the design rather than on the patch.

## Commit messages

Conventional and descriptive:

```
phase 12 (H): SUBMIT_TOKEN_EXPIRED branch convention + signature relax

Phase 12 first cut lifted BUG-3 from 0/5 → 5/5 but BUG-1 stayed at 3/5.
Diagnosis: ...
Two-pronged fix: ...
Replay validation: ...
```

Reference paradigm-limits phases when they're relevant. Keep the *why* in the body, not the title.

## Code style

- TypeScript strict mode (`tsconfig.json` is set up for it).
- Imports use the `.ts` extension (the project uses `allowImportingTsExtensions`).
- Prefer named exports.
- Comments explain *why*, never *what*. The code already says what.

## Reporting bugs

Open an issue with:

- environment (Node version, OS),
- minimal reproduction (a short `DomainProfile` if possible),
- expected vs actual,
- relevant log excerpt or the orchestrator's `outDir` summary.

## Reporting security issues

Please **don't** open a public issue for security reports. See [`SECURITY.md`](./SECURITY.md).

## License

By contributing, you agree that your contributions will be licensed under the Apache License 2.0 — same as the rest of the project. See [`LICENSE`](./LICENSE).
