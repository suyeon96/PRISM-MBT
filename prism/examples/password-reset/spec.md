# Password Reset — Requirements (example spec)

> This is a minimal, intentionally-ambiguous spec used to demonstrate PRISM's
> Parse stage. Real users plug in their own spec under `your-domain/spec.md`
> and point `DomainProfile.specPath` at it.

## Requirements

**R1.** A user can request a password reset for their account. Doing so issues a single-use token and moves the account into a *requested* state.

**R2.** The user submits the token to verify the request. A *valid* token moves the account into the *resetting* state; an *invalid* token is rejected.

**R3.** Tokens are short-lived. A token that has been outstanding for too long is *expired* and must not be accepted.

**R4.** Repeated invalid tokens cause the account to be *locked* for some period. Once locked, REQUEST_RESET is rejected.

**R5.** After the lockout elapses, the account returns to its initial state.

**R6.** In the *resetting* state, the user submits a new password. The system must enforce a password policy (length, digits, uppercase). A weak password is rejected, leaving the state unchanged.

**R7.** A valid new password transitions the account to *done*.

**R8.** Issuing a new REQUEST_RESET while one is already pending invalidates the previous token.

## Deliberate ambiguities

This spec leaves the following undefined on purpose, to demonstrate how
PRISM's Parse stage surfaces ambiguities for review.

- "Short-lived" (R3) — not quantified.
- "Repeated" (R4) — number of failed attempts not specified.
- "Some period" (R4) — lockout duration not specified.
- Password policy (R6) — "length, digits, uppercase" given without thresholds.
- Behaviour for a non-existent user is not specified.

A real adoption would resolve these in the `DomainProfile.policyValues` block
so PRISM's boundary expansion can generate the right test paths.
