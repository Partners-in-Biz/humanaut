import { existsSync, readFileSync, readdirSync } from "fs";
import path from "path";
import type { Pack } from "@/lib/types";
import type { GoldFacts } from "@/lib/gold/types";
import { emptyGold } from "@/lib/gold/types";
import { buildCorePack } from "@/lib/skills/build-pack";

const PACK_DIR = path.join(process.cwd(), "packs");

export function listPacks(): Pack[] {
  const files = readdirSync(PACK_DIR).filter((f) => f.endsWith(".json"));
  const fromDisk = files.map((f) => loadPackFile(path.join(PACK_DIR, f)));
  // core-v1 is generated at run time from gold; preview with empty gold for the picker.
  const preview = buildCorePack(emptyGold(""), { overlayIds: [] });
  return [
    {
      id: "core-v1",
      name: "Core gold-bound mystery shop (SKILL-01…13)",
      version: 1,
      cases: preview.cases,
    },
    ...fromDisk.filter((p) => p.id !== "core-v1"),
  ];
}

export function loadPack(id: string): Pack {
  if (id === "core-v1") {
    return buildCorePack(emptyGold(""), { overlayIds: [] });
  }
  const file = path.join(PACK_DIR, `${id}.json`);
  if (!existsSync(file)) throw new Error(`Unknown pack: ${id}`);
  return loadPackFile(file);
}

/** Build the pack snapshot for a run. core-v1 is filled from frozen gold + overlays. */
export function resolvePackForRun(
  packId: string,
  gold: GoldFacts | null,
  overlayIds: string[] = [],
): Pack {
  if (packId === "core-v1") {
    return buildCorePack(gold ?? emptyGold(""), { overlayIds });
  }
  return loadPack(packId);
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
