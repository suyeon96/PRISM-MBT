# Example — Password Reset

A minimal reference showing how to plug a new domain into PRISM.

This example is intentionally minimal: a clean SUT (no injected defects) and a
DomainProfile. Use it as a template for your own domain.

## Layout

```
prism/examples/password-reset/
├── README.md      # this file
├── spec.md        # natural-language requirements
├── sut.ts         # System Under Test — your real code
└── profile.ts     # DomainProfile — bridges PRISM ↔ your SUT
```

## Wiring it up

In your application entry point, register the profile once:

```ts
import "prism-mbt/examples/password-reset/profile.ts";
// or, if you copied this folder into your project:
import "./your-domain/profile.ts";
```

Then run the pipeline with `feature` set to the profile's feature key:

```bash
AGENT_FEATURE=password/reset npm run prism:demo
```

## Building your own

1. Copy this folder to `your-domain/`.
2. Replace `spec.md` with your natural-language requirements.
3. Replace `sut.ts` with the real code you want to test against.
4. Edit `profile.ts`:
   - Pick a unique `feature` key (e.g. `"checkout/payment"`).
   - List `knownEvents` — the events your SUT can actually handle.
   - Build `canonical.states` / `canonical.events` — map LLM-generated names
     to your SUT's canonical names.
   - Implement `runPathOnSUT` — adapter from canonical event names to your
     SUT's `reduce(state, event)`.
   - Fill `defectCatalog` — ground-truth bugs you've injected (used for
     measuring detection rate).
   - Implement `hypothesizeDefect` — pattern-match failing paths to bug IDs.

See `prism/docs/adding-a-domain.md` for the full guide.
