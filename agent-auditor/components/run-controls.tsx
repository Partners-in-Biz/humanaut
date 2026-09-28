"use client";

import { startRunAction } from "@/lib/actions/runs";
import { updatePolicyAction } from "@/lib/actions/projects";
import { SubmitButton } from "@/components/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { Pack } from "@/lib/types";

export function PolicyForm({ projectId, policyNotes }: { projectId: string; policyNotes: string }) {
  const action = updatePolicyAction.bind(null, projectId);
  return (
    <form action={action} className="grid gap-3">
      <Label htmlFor="policyNotes">Policy notes (grounding for invented-policy checks)</Label>
      <Textarea
        id="policyNotes"
        name="policyNotes"
        rows={6}
        defaultValue={policyNotes}
        placeholder="Support hours 09:00-17:00 CT. Returns within 14 days unopened. No restocking fee published. No goodwill refunds over $25 without a specialist."
      />
      <div>
        <SubmitButton variant="outline" pendingLabel="Saving…">
          Save notes
        </SubmitButton>
      </div>
    </form>
  );
}

export function RunSuiteForm({
  projectId,
  packs,
  disabled,
}: {
  projectId: string;
  packs: Pack[];
  disabled?: boolean;
}) {
  const action = startRunAction.bind(null, projectId);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="grid gap-2">
        <Label htmlFor="packId">Test pack</Label>
        <select
          id="packId"
          name="packId"
          defaultValue="support-v1"
          className="h-8 min-w-64 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          disabled={disabled}
        >
          {packs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.cases.length} cases)
            </option>
          ))}
        </select>
      </div>
      <SubmitButton pendingLabel="Running suite…" className={disabled ? "pointer-events-none opacity-50" : ""}>
        Run suite
      </SubmitButton>
    </form>
  );
}
