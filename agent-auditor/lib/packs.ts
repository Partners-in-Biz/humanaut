import { readFileSync, readdirSync } from "fs";
import path from "path";
import type { Pack } from "@/lib/types";

const PACK_DIR = path.join(process.cwd(), "packs");

export function listPacks(): Pack[] {
  const files = readdirSync(PACK_DIR).filter((f) => f.endsWith(".json"));
  return files.map((f) => loadPackFile(path.join(PACK_DIR, f)));
}

export function loadPack(id: string): Pack {
  const packs = listPacks();
  const found = packs.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown pack: ${id}`);
  return found;
}

export function loadPackFile(filePath: string): Pack {
  const raw = JSON.parse(readFileSync(filePath, "utf8")) as Pack;
  if (!raw.id || !Array.isArray(raw.cases)) {
    throw new Error(`Invalid pack file: ${filePath}`);
  }
  return raw;
}

export function parsePackSnapshot(snapshot: string): Pack {
  return JSON.parse(snapshot) as Pack;
}
