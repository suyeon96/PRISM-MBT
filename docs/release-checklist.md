# Release checklist — v0.1.0 push to GitHub

Internal-only guide. Walk through this list once before publishing the
repository.

## 1. Pre-flight (local)

```bash
# clean working tree
git status                       # must show "nothing to commit"

# everything compiles
npm run typecheck

# tests pass at the documented baseline (70 / 4)
npm test
```

The 4 failing tests in `experiments/baselines/b1_human/model.test.ts` are
intentional — they're the BUG-1/2/3 detection assertions. Anything other
than `70 pass / 4 fail` is a regression.

## 2. Sensitive data sweep

```bash
# no real API key committed (strict regex — placeholders like "sk-ant-..." are fine)
git ls-files | xargs grep -EHn "sk-ant-[a-zA-Z0-9_-]{20,}" 2>/dev/null \
  || echo "OK: no real Anthropic keys in tracked files"

# .env is gitignored
git check-ignore -v .env

# .env.example has the field but no value
grep -E "^ANTHROPIC_API_KEY=" .env.example
```

Expected: the last grep returns `ANTHROPIC_API_KEY=` (blank), not `=sk-ant-...`.

## 3. Create the GitHub repository

1. Create a new public repo on GitHub. Suggested name: `prism-mbt` or
   `prism-fsm-mbt`.
2. **Do not** initialize it with a README, .gitignore, or license — this
   repo already has them.
3. Settings → General → "Default branch" = `main`.

### Suggested repo metadata

- **Description**: *PRISM — a 5-stage agent paradigm (Parse · Refine · Integrate · Simulate · Matrix) that grounds natural-language requirements in measurable code-correctness evidence via FSM + Model-Based Testing.*
- **Homepage**: leave blank for v0.1.0 (no docs site yet)
- **Topics** (used for GitHub search/discovery):
  - `model-based-testing`
  - `mbt`
  - `fsm`
  - `finite-state-machine`
  - `llm`
  - `claude`
  - `anthropic`
  - `traceability`
  - `requirements-engineering`
  - `agentic-software-engineering`
  - `software-engineering-research`
  - `typescript`

### Recommended Settings → Features
- Issues: **on**
- Discussions: optional (turn on if you want an RFC-style channel for paradigm extensions)
- Wiki: **off** (docs live in `prism/docs/` and `experiments/docs/`)
- Sponsorships: optional

### Recommended Settings → Security
- Private vulnerability reporting: **on** (so `SECURITY.md` 's link works)
- Dependabot alerts: **on**
- Dependabot security updates: **on**

## 4. Push

```bash
# add remote (replace ORG/REPO)
git remote add origin git@github.com:ORG/REPO.git

# rename branch if needed
git branch -M main

# push
git push -u origin main
```

After the first push:
- Visit Actions tab → confirm `CI` workflow ran on both Node 22 and 24 and
  passed (test + typecheck + domain-isolation guard).
- If the workflow has not started, double-check that the repo's Actions are
  enabled under Settings → Actions → General.

## 5. Tag v0.1.0

```bash
git tag -a v0.1.0 -m "PRISM v0.1.0 — initial public release

5-run × 2-domain × 5-defect = 25/25 detection (1.00 ± 0.00).
DomainProfile plug-in architecture, saga compensation, sibling-cycle
boundary expansion, counter-event self-loop cycles. See CHANGELOG.md."

git push origin v0.1.0
```

Then on GitHub:
1. Releases → **Draft a new release** → choose `v0.1.0`.
2. Title: `v0.1.0 — Initial public release`.
3. Description: paste the **[0.1.0]** section of `CHANGELOG.md`, plus the
   measured-results table.
4. *Optional:* attach a copy of `experiments/docs/paper.md` rendered to PDF.

## 6. Post-release

- Pin the repo to your GitHub profile if appropriate.
- Add the repo URL to `prism/package.json`'s `repository` field if you plan
  to publish the OSS core to npm later. (Not required for v0.1.0.)
- Open an issue named **RFC: F (3rd domain)** to publicly track the
  transferability extension listed in `CHANGELOG.md`'s "Unreleased".

## 7. If something needs to be redone

The repo is small enough that a force-push to `main` is feasible before any
collaborators have cloned it. After the first external clone, prefer a
follow-up commit and a `v0.1.1` tag over rewriting history.
