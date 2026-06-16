# Adding a domain

PRISM is domain-agnostic. To plug in your own SUT, you create a
**DomainProfile** and register it with the PRISM core. No code in `prism/src/`
needs to change.

## What you need

Three artifacts for your domain:

1. **Spec** — natural-language requirements (`spec.md`)
2. **SUT** — the actual code under test, exposing a `reduce(state, event)` shape
3. **Profile** — the bridge to PRISM (`profile.ts`)

## The DomainProfile contract

[Full interface](../src/domain/types.ts):

```ts
interface DomainProfile {
  feature: string;                   // unique key, e.g. "checkout/payment"
  knownEvents: ReadonlySet<string>;  // canonical event names your SUT handles
  canonical: {
    states: Record<string, readonly string[]>;
    events: Record<string, readonly string[]>;
  };
  runPathOnSUT(events: readonly string[]): SUTRunResult;
  defectCatalog: readonly DefectEntry[];
  hypothesizeDefect(
    events: readonly string[],
    expected: string,
    actual: string,
  ): string | null;
  sutEventHints?: string;            // optional: passed to fsmGenerator prompt
}
```

### Field-by-field

#### `feature`

A unique string. Convention: `<area>/<thing>`, e.g. `password/reset`,
`checkout/payment`, `inventory/restock`. This is the key used by every other
stage's `manifest.json`.

#### `knownEvents`

The canonical event names your SUT can actually handle. Used to filter the
LLM-generated FSM's events: anything not in this set is dropped and surfaced
as `dropped_events`. **Don't fall through silently** — if the FSM generates an
event you don't know, that's evidence of a vocabulary mismatch and should be
visible.

#### `canonical.states` / `canonical.events`

LLM output is non-deterministic — the same concept might come out as
`tokenSent`, `awaiting_token`, `pending_email`, etc. The alias tables let
PRISM converge those onto your SUT's canonical name (e.g. `requested`).

Match order: normalized exact → substring (either direction) → token Jaccard
≥ 0.45. If nothing matches, the original name is preserved.

#### `runPathOnSUT`

A pure function: take a sequence of canonical event names, drive your SUT,
return `{ final: { status }, trace }`. The trace is a list of statuses, one
per event, for the matrix to surface.

Typically this wraps an adapter that:
- converts canonical event names to your SUT's event shape (timestamps,
  parameters)
- maintains an internal clock for time-aware SUT
- calls your `reduce(state, event)` in a loop

#### `defectCatalog`

The ground truth: every defect you've injected, with an ID, the requirement
it violates, a description, and a free-form trigger hint. PRISM compares
`exec.defects_detected` against this to compute the detection rate.

If you're not running an experiment with injected defects, pass `[]` — the
matrix will print `Defect detection rate: 0/0 = n/a` and skip detection
analysis.

#### `hypothesizeDefect`

The inverse problem: given a failing test path, which catalog entry is it
likely flagging? This is necessarily heuristic — implement it as a sequence
of `if` clauses matching the trigger pattern. Return `null` if the failure
doesn't look like any known defect.

For experimental rigor, prefer **specific** patterns. A failure that doesn't
match anything (`null`) is fine — that's the signal that PRISM caught
*something* it can't yet classify, which is itself useful evidence.

#### `sutEventHints` (optional)

A short prose hint injected into the **Refine** stage's LLM prompt to help it
produce an FSM with vocabulary compatible with your SUT. Example:

> "SUT events: REQUEST_RESET, SUBMIT_TOKEN(valid/invalid/expired),
>  SUBMIT_PASSWORD(strong/weak), TICK. Lockout fires after MAX_FAIL failed
>  tokens; token TTL applies to SUBMIT_TOKEN_EXPIRED."

Without this, the FSM may invent events your SUT can't process.

## Registration

```ts
// your-domain/profile.ts
import { registerDomainProfile } from "prism/src/domain/registry.ts";

export const myProfile: DomainProfile = {
  feature: "checkout/payment",
  // ...
};

registerDomainProfile(myProfile);
```

Then **import the profile module once** (anywhere) before running the
pipeline — the import alone registers it:

```ts
// your entry point
import "./your-domain/profile.ts";
```

The pipeline's `getDomainProfile("checkout/payment")` will then succeed.

## Worked example

See [`examples/password-reset/`](../examples/password-reset). The
`experiments/domains/password-reset/profile.ts` and
`experiments/domains/document-approval/profile.ts` files are full-size
reference implementations used in the research.

## Pitfalls

- **FSM vocabulary > SUT vocabulary.** If the LLM-generated FSM has events
  your SUT doesn't handle, every test path using them will fall through.
  Mitigate with `sutEventHints` and inspect `dropped_events` in the matrix.
- **Time-sensitive defects.** If your defects involve TTLs, lockouts,
  deadlines, etc., the FSM must include time-advancing events
  (`LOCK_TIMEOUT`, `ARCHIVE_TIMEOUT`, etc.) — model time explicitly.
- **Cumulative state defects.** If your defects fire after N events (e.g.
  "lock after 5 failures"), make sure the test path generator can produce
  paths of sufficient depth. Increase `traversalLimit` if needed.
