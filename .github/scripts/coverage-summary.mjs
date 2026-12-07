// Prints the Vitest coverage summary (coverage/coverage-summary.json) as a Markdown table.
// Set COVERAGE_OUTCOME to the coverage step's outcome to label a failed run.
import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const summary = JSON.parse(readFileSync(`${root}coverage/coverage-summary.json`, "utf8"));
const metrics = ["lines", "statements", "functions", "branches"];

// The minimum lives only in vitest.config.mts. Importing a .mts file needs Node 22.18+ (CI uses the version in .nvmrc).
let libMinimum;
try {
  const config = (await import(new URL("../../vitest.config.mts", import.meta.url).href)).default;
  libMinimum = config.test?.coverage?.thresholds?.["lib/**"]?.lines;
} catch {
  libMinimum = undefined;
}

function toPosix(file) {
  return relative(root, file).split(sep).join("/");
}

function aggregate(prefix) {
  const totals = Object.fromEntries(metrics.map((m) => [m, { total: 0, covered: 0 }]));
  for (const [file, data] of Object.entries(summary)) {
    if (file === "total" || !toPosix(file).startsWith(prefix)) continue;
    for (const m of metrics) {
      totals[m].total += data[m].total;
      totals[m].covered += data[m].covered;
    }
  }
  return totals;
}

function percent({ total, covered }) {
  return total === 0 ? 100 : (covered / total) * 100;
}

function format(metric) {
  return metric.total === 0 ? "n/a" : `${percent(metric).toFixed(2)}%`;
}

const lib = aggregate("lib/");
const rows = [
  ["`lib/`", lib],
  ["`app/api/` (reported only)", aggregate("app/api/")],
  ["All measured files", summary.total],
];

console.log("## Coverage\n");
if (process.env.COVERAGE_OUTCOME === "failure") {
  console.log("> [!WARNING]\n> From a failed run: tests failed or `lib/` is below its minimum.\n");
}
console.log("| Scope | Lines | Statements | Functions | Branches |");
console.log("| --- | --- | --- | --- | --- |");
for (const [name, data] of rows) {
  console.log(`| ${name} | ${metrics.map((m) => format(data[m])).join(" | ")} |`);
}

if (typeof libMinimum === "number") {
  const passed = percent(lib.lines) >= libMinimum;
  console.log(
    `\n\`lib/\` lines: ${format(lib.lines)}, minimum ${libMinimum}% (from \`vitest.config.mts\`): ${passed ? "passed" : "**below the minimum**"}.`
  );
} else {
  console.log("\nThe `lib/` line minimum is set in `vitest.config.mts` (could not be read here).");
}
