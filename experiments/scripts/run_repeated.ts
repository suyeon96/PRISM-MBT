/**
 * PRISM 반복 측정 — CLAUDE.md §6 의 "5회 반복 / mean + 표준편차" 원칙 적용.
 *
 *  $ npx tsx experiments/scripts/run_repeated.ts
 *
 * 환경변수:
 *   N_RUNS       (default 5)
 *   FEATURES     comma-separated, default "password/reset,document/approval"
 *   AGENT_MODEL  (default claude-opus-4-7)
 *
 * 산출물:
 *   experiments/results/repeated_<ts>/
 *     ├─ summary.json       — 모든 run 의 raw 메트릭
 *     ├─ summary.md         — mean ± std 표 + per-BUG detection
 *     └─ runs/              — 각 run 의 orchestrator outDir 가 옮겨짐
 */
import "dotenv/config";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  runOrchestrator,
  type OrchestratorRunResult,
} from "../../prism/src/agents/orchestrator.ts";
import { getDomainProfile } from "../../prism/src/domain/registry.ts";
import "../domains/password-reset/profile.ts";
import "../domains/document-approval/profile.ts";

const N_RUNS = Number(process.env.N_RUNS ?? "5");
const FEATURES = (process.env.FEATURES ?? "password/reset,document/approval").split(",");

interface PerRun extends OrchestratorRunResult {
  run: number;
  ok: boolean;
  error?: string;
  elapsedMs: number;
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function stddev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(v);
}
function fmt(x: number, d = 2): string {
  return x.toFixed(d);
}

async function runFeature(
  feature: string,
  parentDir: string,
): Promise<PerRun[]> {
  const rows: PerRun[] = [];
  for (let r = 1; r <= N_RUNS; r++) {
    const label = `${feature.replace("/", "_")}_run${r}`;
    console.log(`\n── ${feature} run ${r}/${N_RUNS} ──`);
    const start = Date.now();
    try {
      const result = await runOrchestrator({
        feature,
        resultsRoot: join(parentDir, "runs"),
        runLabel: label,
        silent: false,
      });
      rows.push({
        ...result,
        run: r,
        ok: true,
        elapsedMs: Date.now() - start,
      });
    } catch (e) {
      console.error(`run ${r} failed:`, e instanceof Error ? e.message : e);
      rows.push({
        feature,
        outDir: "",
        fsmAttempts: 0,
        totalCostUsd: 0,
        paths: 0,
        transitionsTotal: 0,
        coverageRatio: 0,
        passRate: 0,
        defectsDetected: [],
        paths_unique: 0,
        run: r,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
        elapsedMs: Date.now() - start,
      });
    }
  }
  return rows;
}

function aggregateMarkdown(byFeature: Record<string, PerRun[]>): string {
  const lines: string[] = [];
  lines.push("# PRISM Repeated Measurement\n");
  lines.push(`> N=${N_RUNS} runs per feature × ${Object.keys(byFeature).length} features.`);
  lines.push(`> Model: ${process.env.AGENT_MODEL ?? "claude-opus-4-7"}.`);
  lines.push(`> Generated: ${new Date().toISOString()}\n`);

  lines.push("## Aggregate (mean ± std over successful runs)\n");
  lines.push("| feature | n_ok | attempts | paths | coverage | pass_rate | detection_rate | cost_usd |");
  lines.push("|---|---|---|---|---|---|---|---|");
  for (const [feature, rows] of Object.entries(byFeature)) {
    const profile = getDomainProfile(feature);
    const totalDefects = profile.defectCatalog.length;
    const ok = rows.filter((r) => r.ok);
    const okN = ok.length;
    const f = (xs: number[]) => `${fmt(mean(xs))} ± ${fmt(stddev(xs))}`;
    const detectionRates = ok.map((r) => totalDefects === 0 ? 0 : r.defectsDetected.length / totalDefects);
    lines.push(
      `| ${feature} | ${okN}/${rows.length} | ${f(ok.map((r) => r.fsmAttempts))} | ${f(ok.map((r) => r.paths))} | ${f(ok.map((r) => r.coverageRatio))} | ${f(ok.map((r) => r.passRate))} | ${f(detectionRates)} | $${fmt(mean(ok.map((r) => r.totalCostUsd)), 4)} |`,
    );
  }

  lines.push("\n## Per-BUG detection (out of N runs)\n");
  for (const [feature, rows] of Object.entries(byFeature)) {
    const profile = getDomainProfile(feature);
    const ok = rows.filter((r) => r.ok);
    lines.push(`\n### \`${feature}\` (n_ok=${ok.length}/${rows.length})\n`);
    lines.push("| BUG | description | caught_runs | rate |");
    lines.push("|---|---|---|---|");
    for (const d of profile.defectCatalog) {
      const caught = ok.filter((r) => r.defectsDetected.includes(d.id)).length;
      const rate = ok.length === 0 ? "n/a" : `${caught}/${ok.length} = ${((caught / ok.length) * 100).toFixed(0)}%`;
      lines.push(`| ${d.id} | ${d.description} | ${caught} | ${rate} |`);
    }
  }

  lines.push("\n## Raw per-run\n");
  for (const [feature, rows] of Object.entries(byFeature)) {
    lines.push(`\n### \`${feature}\`\n`);
    lines.push("| run | ok | attempts | paths | coverage | pass | defects | cost | elapsed_s |");
    lines.push("|---|---|---|---|---|---|---|---|---|");
    for (const r of rows) {
      lines.push(
        `| ${r.run} | ${r.ok ? "✓" : "✗"} | ${r.fsmAttempts} | ${r.paths} | ${fmt(r.coverageRatio)} | ${fmt(r.passRate)} | ${r.defectsDetected.join(",") || "—"} | $${fmt(r.totalCostUsd, 4)} | ${fmt(r.elapsedMs / 1000, 1)} |`,
      );
    }
  }

  return lines.join("\n");
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("[FATAL] ANTHROPIC_API_KEY required");
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const parentDir = join("experiments/results", `repeated_${stamp}`);
  mkdirSync(join(parentDir, "runs"), { recursive: true });

  const byFeature: Record<string, PerRun[]> = {};
  for (const feature of FEATURES) {
    byFeature[feature] = await runFeature(feature, parentDir);
  }

  writeFileSync(join(parentDir, "summary.json"), JSON.stringify({
    n_runs: N_RUNS,
    features: FEATURES,
    model: process.env.AGENT_MODEL ?? "claude-opus-4-7",
    generated_at: new Date().toISOString(),
    runs: byFeature,
  }, null, 2));

  const md = aggregateMarkdown(byFeature);
  writeFileSync(join(parentDir, "summary.md"), md);

  console.log(`\n══════════════════════════════════════════════════════════════`);
  console.log(`Summary written to ${parentDir}/summary.md`);
  for (const [feature, rows] of Object.entries(byFeature)) {
    const ok = rows.filter((r) => r.ok);
    const profile = getDomainProfile(feature);
    const totalDefects = profile.defectCatalog.length;
    const detRates = ok.map((r) => r.defectsDetected.length / totalDefects);
    console.log(`  ${feature}: detection ${fmt(mean(detRates))} ± ${fmt(stddev(detRates))} over ${ok.length}/${rows.length} runs`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
