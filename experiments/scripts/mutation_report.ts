/**
 * Stryker JSON report parser — per-baseline mutation score.
 *   $ npx tsx scripts/mutation_report.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Mutant {
  id: string;
  status: string;
  killedBy?: string[];
  coveredBy?: string[];
}
interface TestInfo {
  id: string;
  name: string;
  location?: { fileName?: string };
}
interface Report {
  files: Record<string, { mutants: Mutant[] }>;
  testFiles?: Record<string, { tests: TestInfo[] }>;
}

function baselineOf(fileName: string): string {
  if (fileName.includes("mutation_baseline1")) return "B1";
  if (fileName.includes("mutation_b2a")) return "B2-A";
  if (fileName.includes("mutation_b3a")) return "B3a";
  return "?";
}

function main() {
  const path = join("results", "stryker-report.json");
  const r = JSON.parse(readFileSync(path, "utf-8")) as Report;

  // map testId → baseline
  const testToBaseline = new Map<string, string>();
  for (const [fileName, info] of Object.entries(r.testFiles ?? {})) {
    const b = baselineOf(fileName);
    for (const t of info.tests) testToBaseline.set(t.id, b);
  }

  const allMutants = Object.values(r.files).flatMap((f) => f.mutants);
  const total = allMutants.length;
  const overallKilled = allMutants.filter((m) => m.status === "Killed" || m.status === "Timeout").length;

  const baselines = ["B1", "B2-A", "B3a"];
  const perBaseline = new Map<string, { killed: number; covered: number }>();
  for (const b of baselines) perBaseline.set(b, { killed: 0, covered: 0 });

  for (const m of allMutants) {
    const killedBys = new Set((m.killedBy ?? []).map((id) => testToBaseline.get(id)).filter(Boolean) as string[]);
    const coveredBys = new Set((m.coveredBy ?? []).map((id) => testToBaseline.get(id)).filter(Boolean) as string[]);
    for (const b of baselines) {
      const entry = perBaseline.get(b)!;
      if (killedBys.has(b)) entry.killed++;
      if (coveredBys.has(b)) entry.covered++;
    }
  }

  const lines: string[] = [];
  lines.push("# Per-baseline Mutation Score (Stryker)\n");
  lines.push(`> Mutated: \`sut/passwordReset_clean.ts\` — total **${total} mutants**.`);
  lines.push(`> Overall (any baseline): killed **${overallKilled}** = **${(overallKilled / total * 100).toFixed(1)}%**\n`);
  lines.push("## Per-baseline\n");
  lines.push("| baseline | killed | covered | mutation_score (killed/total) | rel_score (killed/covered) |");
  lines.push("|---|---|---|---|---|");
  for (const b of baselines) {
    const { killed, covered } = perBaseline.get(b)!;
    const ms = total ? killed / total : 0;
    const rel = covered ? killed / covered : 0;
    lines.push(`| ${b} | ${killed} | ${covered} | ${(ms * 100).toFixed(1)}% | ${(rel * 100).toFixed(1)}% |`);
  }
  lines.push("");
  lines.push("## 해석\n");
  lines.push("- **mutation_score** = killed / total — 전체 mutant 중 잡은 비율 (낮을수록 미커버 부분 많음)");
  lines.push("- **rel_score** = killed / covered — 자기가 cover 한 mutant 만 본 정밀 score (testpath 의 검출력)");
  lines.push("- B1 > B2-A > B3a 의 순서면, **중간 표현 유무 / 사람-LLM 차이가 검출력에 미치는 영향** 직접 측정");
  console.log(lines.join("\n"));
  writeFileSync(join("results", "mutation_per_baseline.md"), lines.join("\n"));
  console.log("\nwrote results/mutation_per_baseline.md");
}

main();
