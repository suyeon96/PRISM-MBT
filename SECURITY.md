# Security Policy

## Supported versions

PRISM is currently pre-1.0. Only the `main` branch receives security fixes.

## Reporting a vulnerability

Please report security issues privately rather than as a public issue.

Open a [GitHub security advisory](../../security/advisories/new) on this repository. Include:

- a short description of the issue,
- minimal steps to reproduce,
- the affected files or stages (parse / refine / integrate / simulate / matrix),
- any logs that don't contain sensitive data.

We aim to acknowledge reports within 5 business days and to publish a fix or
mitigation within 30 days for confirmed issues. Coordinated disclosure
timelines can be arranged for non-trivial cases.

## Scope

In-scope:

- Code execution or data exfiltration via crafted spec / SUT input that
  reaches the PRISM orchestrator.
- Path traversal or arbitrary file write in the `Matrix` stage's output paths.
- Prompt-injection vectors that cause the orchestrator to take destructive
  actions outside of the configured `AGENT_RESULTS_DIR`.

Out-of-scope:

- Anything that requires the attacker to control the `.env` file or the local
  shell. The user supplies their own Anthropic API key; protecting it is the
  user's responsibility.
- Findings in `experiments/` that don't affect `prism/src/` core behavior.
- Denial of service via deliberately expensive LLM prompts. PRISM does not
  rate-limit Anthropic API calls; budget those externally.

## API keys

`.env` is gitignored. `.env.example` ships with the key field blank. If you
accidentally commit an Anthropic key, rotate it immediately from the Anthropic
console and rewrite the commit out of history.
