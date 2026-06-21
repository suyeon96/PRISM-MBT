# Example — Password Reset

A minimal, end-to-end reference for plugging a new domain into PRISM. The SUT
here is intentionally clean (no injected defects) so you can read it as a
template, not as evidence of detection rate. For the experimental version with
injected defects, see [`experiments/domains/password-reset/`](../../../experiments/domains/password-reset).

## Layout

```
prism/examples/password-reset/
├── README.md      this file
├── spec.md        natural-language requirements
├── sut.ts         clean reference System Under Test
└── profile.ts     DomainProfile — the adapter between PRISM and the SUT
```

## What the profile demonstrates

`profile.ts` shows every field of the `DomainProfile` interface in context:

| Field | Where to look | Note |
|---|---|---|
| `feature` | top of `passwordResetExampleProfile` | namespaced under `example/` to avoid clashing with the experimental profile |
| `specPath` | `resolve(HERE, "spec.md")` | absolute path so the orchestrator can load it from any CWD |
| `knownEvents` | derived from `EVENT_ALIASES` keys | dropped events surface as `dropped_events` in the report |
| `canonical.{states,events}` | `STATE_ALIASES`, `EVENT_ALIASES` | maps LLM vocabulary to the SUT's canonical names |
| `runPathOnSUT` | `toSUTEvent` + the loop | stateful — uses the SUT's own state to resolve `_EXPIRED` / `LOCK_TIMEOUT` into a `now` jump |
| `defectCatalog` | `[]` | empty in this clean example; populate when running a study |
| `hypothesizeDefect` | returns `null` | similarly a stub |
| `sutEventHints` | multi-line modeling conventions | tells the Refine stage to keep each negative branch distinct |
| `policyValues` + `counterEvents` | `MAX_FAIL = 5`, `failCount → SUBMIT_TOKEN_INVALID` | drives boundary path expansion for cumulative defects |

## Wiring it up

The example does **not** auto-register. Your entry point registers it explicitly:

```ts
import { registerDomainProfile } from "prism-mbt/domain/registry";
import { passwordResetExampleProfile } from "./profile.ts";

registerDomainProfile(passwordResetExampleProfile);
```

Then run the orchestrator with the matching `feature` key:

```bash
AGENT_FEATURE=example/password-reset npm run agent:demo
```

Artifacts (`1_analysis.json` … `5_traceability.md`) land in `experiments/results/agent_run_<timestamp>/`
by default, or wherever `AGENT_RESULTS_DIR` points.

## Adapting this to your own domain

1. Copy this folder to `your-domain/`.
2. Replace `spec.md` with your natural-language requirements.
3. Replace `sut.ts` with the code you want to test against.
4. Edit `profile.ts`:
   - Change `feature` to a unique key (e.g. `"checkout/payment"`).
   - Adjust `STATE_ALIASES` / `EVENT_ALIASES` to your SUT's canonical names.
   - Rewrite `toSUTEvent` and `runPathOnSUT` for your SUT's event shape.
   - Populate `defectCatalog` and `hypothesizeDefect` if you are running a study.
   - Fill `policyValues` and `counterEvents` with your SUT's *correct* policy thresholds.

See [`prism/docs/adding-a-domain.md`](../../docs/adding-a-domain.md) for the
full guide and the rationale behind each field.
