/**
 * Vibe 코드 evaluator — LLM 이 생성한 sut_module_code 를 격리 실행하여
 * B1 ground-truth paths 를 흘려보내고 spec 부합률을 측정.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { generatePaths } from "../baselines/b1_human/paths.ts";
import { canonState } from "./canonical.ts";
import type { PREvent } from "../baselines/b1_human/machine.ts";

const DANGEROUS = ["require(", "child_process", "fs.", "process.", "fetch(", "import("];

export interface VibeRunResult {
  ok: boolean;
  pathResults: Array<{
    pathId: string;
    events: string[];
    expected: string;
    actual: string;
    match: boolean;
  }>;
  passRate: number;
  defectsDetected: string[];
  error?: string;
}

export async function evaluateVibeCode(code: string): Promise<VibeRunResult> {
  for (const tok of DANGEROUS) {
    if (code.includes(tok)) {
      return { ok: false, pathResults: [], passRate: 0, defectsDetected: [], error: `dangerous token "${tok}" in vibe code` };
    }
  }
  const dir = mkdtempSync(join(tmpdir(), "vibe-"));
  const file = join(dir, "vibe_sut.ts");
  try {
    writeFileSync(file, code);
    const mod = (await import(pathToFileURL(file).href + `?t=${Date.now()}`)) as {
      initial?: () => unknown;
      reduce?: (s: unknown, e: unknown) => unknown;
      POLICY?: { TOKEN_TTL_MS?: number; MAX_FAIL?: number; LOCK_MS?: number };
    };
    if (typeof mod.initial !== "function" || typeof mod.reduce !== "function") {
      return { ok: false, pathResults: [], passRate: 0, defectsDetected: [], error: "missing initial/reduce exports" };
    }
    const init = mod.initial;
    const reduce = mod.reduce;
    const TTL = mod.POLICY?.TOKEN_TTL_MS ?? 15 * 60 * 1000;
    const LOCK = mod.POLICY?.LOCK_MS ?? 30 * 60 * 1000;

    const paths = generatePaths();
    const pathResults: VibeRunResult["pathResults"] = [];
    const detected = new Set<string>();
    let pass = 0;
    for (const p of paths) {
      let state = init() as { status: string; tokenIssuedAt?: number | null; lockUntil?: number | null } & Record<string, unknown>;
      let now = 1_700_000_000_000;
      for (const ev of p.events) {
        const sutEvent = adaptEvent(state, ev, { now, TTL, LOCK });
        if (sutEvent === null) continue;
        state = reduce(state, sutEvent) as typeof state;
        now += 1000;
      }
      const actual = canonState(String(state.status));
      const expected = canonState(p.expectedFinalStateValue);
      const match = actual === expected;
      if (match) pass++;
      pathResults.push({ pathId: p.id, events: p.events.map((e) => e.type), expected, actual, match });
      if (!match) {
        const hyp = hypothesize(p.events.map((e) => e.type), expected, actual);
        if (hyp) detected.add(hyp);
      }
    }
    return {
      ok: true,
      pathResults,
      passRate: pass / paths.length,
      defectsDetected: [...detected],
    };
  } catch (e) {
    return { ok: false, pathResults: [], passRate: 0, defectsDetected: [], error: e instanceof Error ? e.message : String(e) };
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* noop */ }
  }
}

function adaptEvent(
  state: { tokenIssuedAt?: number | null; lockUntil?: number | null },
  ev: PREvent,
  ctx: { now: number; TTL: number; LOCK: number },
): { type: string; [k: string]: unknown } | null {
  switch (ev.type) {
    case "REQUEST_RESET":
      return { type: "REQUEST_RESET", now: ctx.now };
    case "SUBMIT_TOKEN_VALID":
      return { type: "SUBMIT_TOKEN", token: "valid", now: ctx.now };
    case "SUBMIT_TOKEN_INVALID":
      return { type: "SUBMIT_TOKEN", token: "invalid", now: ctx.now };
    case "SUBMIT_TOKEN_EXPIRED": {
      const issued = state.tokenIssuedAt ?? ctx.now;
      return { type: "SUBMIT_TOKEN", token: "valid", now: issued + ctx.TTL + 1 };
    }
    case "SUBMIT_PASSWORD_VALID":
      return { type: "SUBMIT_PASSWORD", password: "Password1", now: ctx.now };
    case "SUBMIT_PASSWORD_INVALID":
      return { type: "SUBMIT_PASSWORD", password: "password1", now: ctx.now };
    case "LOCK_TIMEOUT": {
      const until = state.lockUntil ?? ctx.now;
      return { type: "TICK", now: until + 1 };
    }
  }
}

function hypothesize(events: string[], expected: string, actual: string): string | null {
  if (events.includes("SUBMIT_TOKEN_EXPIRED") && expected === "idle" && actual !== "idle")
    return "BUG-1";
  if (events.includes("SUBMIT_TOKEN_INVALID")) {
    if (expected === "locked" && actual !== "locked") return "BUG-2";
    if (events.includes("LOCK_TIMEOUT") && expected === "idle" && actual !== "idle") return "BUG-2";
  }
  if (events.includes("SUBMIT_PASSWORD_INVALID") && expected === "resetting" && actual === "done")
    return "BUG-3";
  return null;
}
