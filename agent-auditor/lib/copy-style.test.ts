import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOTS = ["app", "components", "lib", "packs"];

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "ui" || entry === "node_modules") continue;
      out.push(...filesUnder(full));
      continue;
    }
    if (/\.(ts|tsx|json|md)$/.test(entry)) out.push(full);
  }
  return out;
}

test("operator, report, and PDF copy does not use em dashes", () => {
  const files = [
    ...ROOTS.flatMap((dir) => filesUnder(dir)),
    "README.md",
    "prisma/seed.ts",
  ];
  const offenders = files.filter((file) => readFileSync(file, "utf8").includes("\u2014"));
  assert.deepEqual(offenders, []);
});
