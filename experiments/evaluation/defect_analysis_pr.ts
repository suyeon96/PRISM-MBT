/**
 * Baseline1 의 path 들을 SUT 에 실행하여 mismatch path 를 결함과 매핑.
 * § 6 의 "defect_detection_capability" 지표를 사람이 읽을 수 있는 표로 출력.
 *
 *   $ npx tsx evaluation/defect_analysis.ts
 */
import { generatePaths } from "../baselines/b1_human/paths.ts";
import { runPathOnSUT } from "../baselines/b1_human/adapter.ts";
import { DEFECT_CATALOG } from "./defect_catalog_pr.ts";

interface Mismatch {
  pathId: string;
  events: string[];
  expected: string;
  actual: string;
}

function hypothesizeDefect(m: Mismatch): string {
  const evs = m.events;
  // BUG-1: REQUEST_RESET → SUBMIT_TOKEN_EXPIRED 만 했는데 idle 대신 resetting
  if (
    evs.includes("SUBMIT_TOKEN_EXPIRED") &&
    m.expected === "idle" &&
    m.actual !== "idle"
  ) return "BUG-1";
  // BUG-2: invalid 5번 후 locked 가야 하는데 requested 그대로 / LOCK_TIMEOUT 무의미
  const invalidCount = evs.filter((e) => e === "SUBMIT_TOKEN_INVALID").length;
  if (invalidCount >= 5 && m.expected === "locked" && m.actual === "requested") return "BUG-2";
  if (invalidCount >= 5 && evs.includes("LOCK_TIMEOUT")) return "BUG-2";
  // BUG-3: invalid password 가 통과되어 resetting 대신 done
  if (
    evs.includes("SUBMIT_PASSWORD_INVALID") &&
    m.expected === "resetting" &&
    m.actual === "done"
  ) return "BUG-3";
  return "UNKNOWN";
}

export interface AnalysisReport {
  totalPaths: number;
  passedPaths: number;
  mismatches: Array<Mismatch & { hypothesizedDefect: string }>;
  detectedDefects: string[];
  defectDetectionRate: number;
}

export function analyze(): AnalysisReport {
  const paths = generatePaths();
  const mismatches: Array<Mismatch & { hypothesizedDefect: string }> = [];
  let passed = 0;
  for (const p of paths) {
    const { final } = runPathOnSUT(p.events);
    if (final.status === p.expectedFinalStateValue) {
      passed++;
    } else {
      const m: Mismatch = {
        pathId: p.id,
        events: p.events.map((e) => e.type),
        expected: p.expectedFinalStateValue,
        actual: final.status,
      };
      mismatches.push({ ...m, hypothesizedDefect: hypothesizeDefect(m) });
    }
  }
  const detected = Array.from(new Set(mismatches.map((m) => m.hypothesizedDefect))).filter(
    (d) => d !== "UNKNOWN",
  );
  return {
    totalPaths: paths.length,
    passedPaths: passed,
    mismatches,
    detectedDefects: detected,
    defectDetectionRate: detected.length / DEFECT_CATALOG.length,
  };
}

function main() {
  const r = analyze();
  console.log("=".repeat(70));
  console.log("Baseline1 — Defect Detection Analysis");
  console.log("=".repeat(70));
  console.log(`Total paths generated: ${r.totalPaths}`);
  console.log(`Passed (SUT matches model): ${r.passedPaths}`);
  console.log(`Mismatches (potential defect signal): ${r.mismatches.length}`);
  console.log();
  console.log("Mismatched paths:");
  for (const m of r.mismatches) {
    console.log(
      `  ${m.pathId.padEnd(4)} [${m.events.join(" → ")}]\n` +
        `       expected=${m.expected}  actual=${m.actual}  hyp=${m.hypothesizedDefect}`,
    );
  }
  console.log();
  console.log("Defect catalog:");
  for (const d of DEFECT_CATALOG) {
    const hit = r.detectedDefects.includes(d.id);
    console.log(`  ${hit ? "✅" : "❌"} ${d.id} — ${d.description}`);
  }
  console.log();
  console.log(
    `Defect detection rate: ${r.detectedDefects.length}/${DEFECT_CATALOG.length} = ${(r.defectDetectionRate * 100).toFixed(0)}%`,
  );
}

// tsx 의 process.argv[1] 매칭이 환경마다 다름 — 직접 실행 가드 대신 항상 main.
main();
