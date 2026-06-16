/** Scenario 2 — 문서 승인 워크플로의 결함 탐지 분석. */
import { generatePaths } from "../baselines/b1_human_da/paths.ts";
import { runPathOnSUT2 } from "../baselines/b1_human_da/adapter.ts";
import { DEFECT_CATALOG_2 } from "./defect_catalog_da.ts";

function hypothesize(events: string[], expected: string, actual: string): string | null {
  const rejectCount = events.filter((e) => e === "REJECT").length;
  if (rejectCount >= 3 && expected === "managerReview" && actual !== "managerReview") return "BUG-A1";
  if (events.includes("PUBLISH_AFTER_EXPIRY") && expected === "draft" && actual !== "draft") return "BUG-A2";
  return null;
}

function main() {
  const paths = generatePaths();
  const detected = new Set<string>();
  const mismatches: Array<{ id: string; events: string[]; expected: string; actual: string; hyp: string | null }> = [];
  let pass = 0;
  for (const p of paths) {
    const { final } = runPathOnSUT2(p.events);
    if (final.status === p.expected) pass++;
    else {
      const hyp = hypothesize(p.events.map((e) => e.type), p.expected, final.status);
      if (hyp) detected.add(hyp);
      mismatches.push({ id: p.id, events: p.events.map((e) => e.type), expected: p.expected, actual: final.status, hyp });
    }
  }
  console.log("=".repeat(70));
  console.log("Scenario 2 (Document Approval) — Defect Detection");
  console.log("=".repeat(70));
  console.log(`Total paths: ${paths.length}, pass=${pass}, mismatches=${mismatches.length}`);
  console.log("\nMismatches:");
  for (const m of mismatches) {
    console.log(`  ${m.id.padEnd(4)} [${m.events.join(" → ")}]\n       expected=${m.expected} actual=${m.actual} hyp=${m.hyp ?? "(unknown)"}`);
  }
  console.log("\nDefect catalog:");
  for (const d of DEFECT_CATALOG_2) console.log(`  ${detected.has(d.id) ? "✅" : "❌"} ${d.id} — ${d.description}`);
  console.log(`\nDefect detection rate: ${detected.size}/${DEFECT_CATALOG_2.length} = ${(detected.size / DEFECT_CATALOG_2.length * 100).toFixed(0)}%`);
}

main();
