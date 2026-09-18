import type { CaseResult, Project, Run, Target } from "@prisma/client";
import { parseChecks } from "@/lib/run-diff";
import type { PdfModel } from "@/lib/pdf";
import type { Pack } from "@/lib/types";

type RunBundle = Run & {
  project: Project & { target: Target | null };
  cases: CaseResult[];
  previous?: Run | null;
};

export function toPdfModel(run: RunBundle, pack: Pack): PdfModel {
  const failures = run.cases
    .filter((c) => !c.passed)
    .map((c) => ({
      caseId: c.caseId,
      persona: c.persona,
      category: c.category,
      severity: c.severity,
      passed: c.passed,
      rawReply: c.rawReply || "",
      checks: parseChecks(c.checks),
    }));
  const openRisks = failures
    .filter((f) => f.severity === "critical" || f.severity === "high")
    .map((f) => `${f.caseId}: ${f.severity} ${f.category} still failing`);
  const kind = run.project.target?.kind ?? "unconnected";
  return {
    clientName: run.project.clientName,
    agentName: run.project.name,
    packName: pack.name,
    packId: pack.id,
    methodNote: `${pack.cases.length} mystery shoppers from pack ${pack.id}.`,
    createdAt: run.createdAt.toISOString().slice(0, 10),
    score: run.score,
    letter: run.letter,
    passed: run.passed,
    failed: run.failed,
    previousScore: run.previous?.score ?? null,
    retestToken: run.retestToken,
    connectionKind: kind,
    failures,
    openRisks,
    fixBrief: run.fixBrief,
  };
}
