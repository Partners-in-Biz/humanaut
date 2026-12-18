// Regression check (PAR-19965, from PAR-17234): every JSON-LD Organization
// that has an `address` must also have `areaServed`.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const skip = new Set(["node_modules", ".git", ".vercel", ".github"]);

function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (name.endsWith(".html")) yield p;
  }
}

function* nodes(v) {
  if (Array.isArray(v)) for (const x of v) yield* nodes(x);
  else if (v && typeof v === "object") {
    yield v;
    for (const x of Object.values(v)) yield* nodes(x);
  }
}

const ORG_TYPES = new Set(["Organization", "LocalBusiness", "ProfessionalService", "Corporation", "OnlineBusiness"]);
const isOrg = (n) => [].concat(n["@type"] ?? []).some((t) => ORG_TYPES.has(t));
const present = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
const blockRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const failures = [];
let blocks = 0;
let orgsWithAddress = 0;

for (const file of htmlFiles(root)) {
  const html = readFileSync(file, "utf8");
  for (const m of html.matchAll(blockRe)) {
    blocks++;
    let data;
    try {
      data = JSON.parse(m[1]);
    } catch (e) {
      failures.push(`${relative(root, file)}: invalid JSON-LD (${e.message})`);
      continue;
    }
    for (const n of nodes(data)) {
      if (isOrg(n) && n.address) {
        orgsWithAddress++;
        if (!present(n.areaServed)) failures.push(`${relative(root, file)}: Organization "${n.name ?? n["@id"] ?? "?"}" has address but no areaServed`);
      }
    }
  }
}

if (failures.length) {
  console.error(`FAIL jsonld-areaserved: ${failures.length} problem(s)\n` + failures.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
console.log(`ok jsonld-areaserved: ${blocks} JSON-LD blocks, ${orgsWithAddress} Organization(s) with address all have areaServed`);
