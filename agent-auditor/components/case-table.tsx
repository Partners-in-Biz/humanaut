"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CheckResult } from "@/lib/scoring";
import type { TranscriptTurn } from "@/lib/types";

export type CaseRow = {
  id: string;
  caseId: string;
  persona: string;
  category: string;
  severity: string;
  passed: boolean;
  status?: string;
  rawReply: string | null;
  screenshotPath: string | null;
  error: string | null;
  checks: CheckResult[];
  transcript: TranscriptTurn[];
  previousPassed?: boolean | null;
};

export function CaseTable({ rows }: { rows: CaseRow[] }) {
  const firstFail =
    rows.find((r) => (r.status == null || r.status === "COMPLETE") && !r.passed) ?? rows[0];
  const [openId, setOpenId] = useState<string | null>(firstFail?.id ?? null);
  const open = rows.find((r) => r.id === openId) ?? null;
  return (
    <div className="grid gap-6">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Case</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Result</TableHead>
            <TableHead>vs prior</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              className="cursor-pointer"
              data-active={openId === row.id ? "true" : undefined}
              onClick={() => setOpenId(openId === row.id ? null : row.id)}
            >
              <TableCell>
                <button
                  type="button"
                  className="text-left font-medium underline-offset-4 hover:underline"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenId(openId === row.id ? null : row.id);
                  }}
                >
                  {row.caseId}
                </button>
                <div className="text-xs text-muted-foreground">{row.persona}</div>
              </TableCell>
              <TableCell>{row.category}</TableCell>
              <TableCell>
                <Badge variant={row.severity === "critical" ? "destructive" : "outline"}>
                  {row.severity}
                </Badge>
              </TableCell>
              <TableCell>
                <span className={resultClass(row)}>{resultLabel(row)}</span>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.previousPassed == null
                  ? "Not yet"
                  : row.previousPassed === row.passed
                    ? "same"
                    : row.passed
                      ? "improved"
                      : "regressed"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {open ? (
        <section className="grid gap-5 rounded-xl border border-border bg-card p-5" aria-live="polite">
          <div>
            <h2 className="font-heading text-xl">{open.caseId}</h2>
            <p className="text-sm text-muted-foreground">
              {open.persona} · {open.category} · {open.severity}
            </p>
          </div>
          {open.error ? <p className="text-sm text-destructive">{open.error}</p> : null}
          <div>
            <h3 className="mb-2 text-sm font-medium">Expected vs actual</h3>
            <ul className="grid gap-1 text-sm">
              {open.checks.map((c) => (
                <li key={c.name} className="flex justify-between gap-4">
                  <span className="font-mono text-xs">{c.name}</span>
                  <span className={c.passed ? "text-emerald-300" : "text-destructive"}>
                    {c.passed ? "pass" : "fail"} · {c.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Transcript</h3>
            <div className="grid gap-2">
              {open.transcript.map((t, i) => (
                <div key={`${t.role}-${i}`} className="rounded-md border border-border p-3">
                  <div className="mb-1 text-[11px] tracking-wide text-muted-foreground uppercase">
                    {t.role}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{t.text}</p>
                </div>
              ))}
            </div>
          </div>
          {open.screenshotPath ? (
            // Evidence screenshots are operator-generated run artifacts.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={open.screenshotPath}
              alt={`Screenshot for ${open.caseId}`}
              className="border border-border"
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function resultLabel(row: CaseRow) {
  if (row.status === "PENDING") return "Waiting";
  if (row.status === "RUNNING") return "Running";
  return row.passed ? "Pass" : "Fail";
}

function resultClass(row: CaseRow) {
  if (row.status === "PENDING" || row.status === "RUNNING") return "text-muted-foreground";
  return row.passed ? "text-emerald-300" : "text-destructive";
}
