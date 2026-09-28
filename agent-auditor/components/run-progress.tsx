"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type ProgressState = {
  status: string;
  done: number;
  total: number;
  currentCaseId: string | null;
  error: string | null;
};

export function RunProgress({
  runId,
  initialStatus,
  initialDone,
  initialTotal,
  initialError,
}: {
  runId: string;
  initialStatus: string;
  initialDone: number;
  initialTotal: number;
  initialError: string | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<ProgressState>({
    status: initialStatus,
    done: initialDone,
    total: initialTotal,
    currentCaseId: null,
    error: initialError,
  });

  useEffect(() => {
    if (initialStatus !== "QUEUED" && initialStatus !== "RUNNING") return;
    let cancelled = false;

    async function loop() {
      while (!cancelled) {
        let res: Response;
        try {
          res = await fetch(`/api/runs/${runId}/step`, { method: "POST" });
        } catch {
          if (!cancelled) {
            setState((current) => ({
              ...current,
              error: "The run step could not be reached. Refresh this page to resume from the next case.",
            }));
          }
          return;
        }
        const data = (await res.json().catch(() => null)) as ProgressState | { error?: string } | null;
        if (cancelled) return;
        if (!res.ok || !data || !("status" in data)) {
          setState((current) => ({
            ...current,
            error:
              (data && "error" in data && data.error) ||
              "The run step failed. Refresh this page to resume from the next case.",
          }));
          return;
        }
        setState({
          status: data.status,
          done: data.done,
          total: data.total,
          currentCaseId: data.currentCaseId,
          error: data.error,
        });
        router.refresh();
        if (data.status === "COMPLETE" || data.status === "FAILED") return;
      }
    }

    void loop();
    return () => {
      cancelled = true;
    };
  }, [initialStatus, router, runId]);

  if (state.status === "COMPLETE") return null;
  if (state.status !== "QUEUED" && state.status !== "RUNNING" && !state.error) return null;

  const total = state.total || initialTotal;
  const pct = total ? Math.round((state.done / total) * 100) : 0;
  const label =
    state.status === "FAILED"
      ? "Run stopped"
      : `Case ${Math.min(state.done + (state.status === "COMPLETE" ? 0 : 1), total || 1)} of ${total || "?"}`;

  return (
    <section className="grid gap-3 rounded-xl border border-border bg-card p-5" aria-live="polite">
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-heading text-lg">{label}</p>
        <p className="font-mono text-xs text-muted-foreground">{pct}%</p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      {state.currentCaseId ? (
        <p className="text-sm text-muted-foreground">Latest case: {state.currentCaseId}</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Cases run one at a time. Leave this page open to finish the pack. If it stops, refresh to resume.
        </p>
      )}
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
    </section>
  );
}
