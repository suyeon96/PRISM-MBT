/**
 * RQ4 — 반복 일관성 (determinism).
 * 같은 spec 으로 5회 실행 시 생성물의 의미적 Jaccard 평균.
 *
 * 측정:
 *   - **FSM Jaccard**: B2 LLM FSM 의 transition set 간 (FSM 결정성)
 *   - **Test Jaccard**: B3 paths 의 event-sequence set 간 (테스트 결정성)
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

function pairwiseJaccard(sets: Array<Set<string>>): number {
  if (sets.length < 2) return 1;
  let total = 0;
  let count = 0;
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const a = sets[i];
      const b = sets[j];
      if (a.size === 0 && b.size === 0) {
        total += 1;
        count++;
        continue;
      }
      let inter = 0;
      for (const x of a) if (b.has(x)) inter++;
      const union = a.size + b.size - inter;
      total += union > 0 ? inter / union : 0;
      count++;
    }
  }
  return count > 0 ? total / count : 0;
}

export function fsmJaccardForModel(model: string): { ratio: number; n: number } {
  const dir = join("results", "raw", model, "b2");
  let runs: Array<{ run: number; transitions: Set<string> }> = [];
  try {
    const files = readdirSync(dir).filter((f) => f.startsWith("run_") && f.endsWith(".json"));
    for (const f of files) {
      const data = JSON.parse(readFileSync(join(dir, f), "utf-8"));
      const ts = new Set<string>(
        data.output.transitions.map((t: { from: string; event: string; to: string }) =>
          `${t.from}|${t.event}|${t.to}`,
        ),
      );
      runs.push({ run: Number(f.match(/(\d+)/)?.[1] ?? 0), transitions: ts });
    }
  } catch {
    return { ratio: 0, n: 0 };
  }
  return { ratio: pairwiseJaccard(runs.map((r) => r.transitions)), n: runs.length };
}

export function testJaccardForModel(model: string): { ratio: number; n: number } {
  const dir = join("results", "raw", model, "b3");
  let runs: Array<Set<string>> = [];
  try {
    const files = readdirSync(dir).filter((f) => f.startsWith("run_") && f.endsWith(".json"));
    for (const f of files) {
      const data = JSON.parse(readFileSync(join(dir, f), "utf-8"));
      const sigs = new Set<string>(
        data.plan.paths.map((p: { events: string[] }) => p.events.join("|")),
      );
      runs.push(sigs);
    }
  } catch {
    return { ratio: 0, n: 0 };
  }
  return { ratio: pairwiseJaccard(runs), n: runs.length };
}

/** Generic Jaccard for raw collections (used by B3a / B3b later). */
export function pairwiseJaccardGeneric(setLists: Array<Set<string>>): number {
  return pairwiseJaccard(setLists);
}

function main() {
  const models = ["claude-opus-4-7", "claude-sonnet-4-6"];
  console.log("RQ4 — Determinism via pairwise Jaccard");
  console.log("=".repeat(60));
  for (const m of models) {
    const fsm = fsmJaccardForModel(m);
    const test = testJaccardForModel(m);
    console.log(
      `${m.padEnd(22)} FSM Jaccard=${fsm.ratio.toFixed(3)} (n=${fsm.n})  Test Jaccard=${test.ratio.toFixed(3)} (n=${test.n})`,
    );
  }
}

if (process.argv[1]?.endsWith("consistency.ts")) main();
