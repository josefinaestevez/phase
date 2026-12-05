// Prints the Vitest coverage summary (coverage/coverage-summary.json) as a Markdown table.
import { readFileSync } from "node:fs";
import { relative } from "node:path";

const summary = JSON.parse(readFileSync("coverage/coverage-summary.json", "utf8"));
const metrics = ["lines", "statements", "functions", "branches"];

function aggregate(prefix) {
  const totals = Object.fromEntries(metrics.map((m) => [m, { total: 0, covered: 0 }]));
  for (const [file, data] of Object.entries(summary)) {
    if (file === "total" || !relative(process.cwd(), file).startsWith(prefix)) continue;
    for (const m of metrics) {
      totals[m].total += data[m].total;
      totals[m].covered += data[m].covered;
    }
  }
  return totals;
}

function pct({ total, covered }) {
  return total === 0 ? "n/a" : `${((covered / total) * 100).toFixed(2)}%`;
}

const rows = [
  ["`lib/`", aggregate("lib/")],
  ["`app/api/`", aggregate("app/api/")],
  ["All measured files", summary.total],
];

console.log("## Coverage\n");
console.log("| Scope | Lines | Statements | Functions | Branches |");
console.log("| --- | --- | --- | --- | --- |");
for (const [name, data] of rows) {
  console.log(`| ${name} | ${metrics.map((m) => pct(data[m])).join(" | ")} |`);
}
console.log("\nThe `lib/` line minimum is set in `vitest.config.mts`.");
