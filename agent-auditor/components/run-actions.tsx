"use client";

import { generateFixBriefAction, retestAction } from "@/lib/actions/runs";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";

export function RunActions({
  projectId,
  runId,
  hasFixBrief,
  hasRetestToken,
}: {
  projectId: string;
  runId: string;
  hasFixBrief: boolean;
  hasRetestToken: boolean;
}) {
  const fixAction = generateFixBriefAction.bind(null, projectId, runId);
  const retest = retestAction.bind(null, projectId, runId);
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline">
        <a href={`/projects/${projectId}/runs/${runId}/report`}>Open report</a>
      </Button>
      <Button asChild variant="outline">
        <a href={`/api/runs/${runId}/pdf`}>Export PDF</a>
      </Button>
      <form action={fixAction}>
        <SubmitButton variant="outline" pendingLabel="Writing brief…">
          {hasFixBrief ? "Regenerate Fix Brief" : "Generate Fix Brief"}
        </SubmitButton>
      </form>
      {hasFixBrief ? (
        <Button asChild variant="ghost">
          <a href={`/api/runs/${runId}/fix-brief`}>Download fix-brief.md</a>
        </Button>
      ) : null}
      {hasRetestToken ? (
        <form action={retest}>
          <SubmitButton pendingLabel="Re-running…">Re-test after the client applies the patch</SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
