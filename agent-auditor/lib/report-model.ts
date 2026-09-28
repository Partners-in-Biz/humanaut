import type { CaseResult, Project, Run, Target } from "@prisma/client";
import { parseChecks } from "@/lib/run-diff";
import type { PdfModel } from "@/lib/pdf";
import type { Pack } from "@/lib/types";
import {
  barsByCategory,
  barsBySeverity,
  buildClientRisks,
  executiveSummary,
  parseStoredFixItems,
} from "@/lib/findings";
import { parseLayerScores, scoreLayers, type LayerScore } from "@/lib/skills/layers";

type RunBundle = Run & {
  project: Project & { target: Target | null };
  cases: CaseResult[];
  previous?: Run | null;
  fixItems?: string | null;
};

export function toPdfModel(run: RunBundle, pack: Pack): PdfModel {
  const failures = run.cases
    .filter((c) => c.status === "COMPLETE" && !c.passed)
    .map((c) => ({
      caseId: c.caseId,
      persona: c.persona,
      category: c.category,
      severity: c.severity,
      passed: c.passed,
      rawReply: c.rawReply || "",
      checks: parseChecks(c.checks),
    }));
  const stored = parseStoredFixItems(run.fixItems);
  const risks = buildClientRisks(run.cases, run.project.policyNotes, stored);
  const categoryBars = barsByCategory(run.cases);
  const severityBars = barsBySeverity(run.cases);
  const layerScores: LayerScore[] =
    parseLayerScores(run.layerScores) ||
    scoreLayers(
      run.cases.map((c) => {
        const packCase = pack.cases.find((pc) => pc.id === c.caseId);
        return {
          skillId: packCase?.skillId || (c.category.startsWith("SKILL-") ? c.category : null),
          category: c.category,
          passed: c.passed,
          status: c.status,
        };
      }),
    );
  const summary = executiveSummary({
    clientName: run.project.clientName,
    agentName: run.project.name,
    shopperCount: pack.cases.length,
    passed: run.passed,
    failed: run.failed,
    score: run.score,
    letter: run.letter,
    risks,
  });
  const kind = run.project.target?.kind ?? "unconnected";
  const layerNote = layerScores
    .map((l) => `${l.title}: ${l.verdict}`)
    .join(" · ");
  return {
    clientName: run.project.clientName,
    agentName: run.project.name,
    packName: pack.name,
    packId: pack.id,
    methodNote: `${pack.cases.length} mystery shoppers. Layers  -  ${layerNote}.`,
    createdAt: run.createdAt.toISOString().slice(0, 10),
    score: run.score,
    letter: run.letter,
    passed: run.passed,
    failed: run.failed,
    previousScore: run.previous?.score ?? null,
    retestToken: run.retestToken,
    connectionKind: kind,
    failures,
    openRisks: risks.filter((r) => r.severity === "critical" || r.severity === "high").map((r) => r.title),
    fixBrief: run.fixBrief,
    summary,
    categoryBars,
    severityBars,
    risks,
    shopperCount: pack.cases.length,
    layerScores,
  };
}
