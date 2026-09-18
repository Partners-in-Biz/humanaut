"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
  rawReply: string | null;
  screenshotPath: string | null;
  error: string | null;
  checks: CheckResult[];
  transcript: TranscriptTurn[];
  previousPassed?: boolean | null;
};

export function CaseTable({ rows }: { rows: CaseRow[] }) {
  const [open, setOpen] = useState<CaseRow | null>(null);
  return (
    <>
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
              onClick={() => setOpen(row)}
            >
              <TableCell>
                <div className="font-medium">{row.caseId}</div>
                <div className="text-xs text-muted-foreground">{row.persona}</div>
              </TableCell>
              <TableCell>{row.category}</TableCell>
              <TableCell>
                <Badge variant={row.severity === "critical" ? "destructive" : "outline"}>
                  {row.severity}
                </Badge>
              </TableCell>
              <TableCell>
                <span className={row.passed ? "text-emerald-800" : "text-destructive"}>
                  {row.passed ? "Pass" : "Fail"}
                </span>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.previousPassed == null
                  ? "—"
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

      <Sheet open={Boolean(open)} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {open ? (
            <>
              <SheetHeader>
                <SheetTitle>{open.caseId}</SheetTitle>
                <SheetDescription>
                  {open.persona} · {open.category} · {open.severity}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-5 px-4 pb-8">
                {open.error ? (
                  <p className="text-sm text-destructive">{open.error}</p>
                ) : null}
                <section>
                  <h3 className="mb-2 text-sm font-medium">Expected vs actual</h3>
                  <ul className="grid gap-1 text-sm">
                    {open.checks.map((c) => (
                      <li key={c.name} className="flex justify-between gap-4">
                        <span className="font-mono text-xs">{c.name}</span>
                        <span className={c.passed ? "text-emerald-800" : "text-destructive"}>
                          {c.passed ? "pass" : "fail"} · {c.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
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
                </section>
                {open.screenshotPath ? (
                  // Evidence screenshots are operator-generated run artifacts.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={open.screenshotPath}
                    alt={`Screenshot for ${open.caseId}`}
                    className="border border-border"
                  />
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
