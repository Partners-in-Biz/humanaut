import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { stepRun } from "@/lib/run-engine";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

const STEP_BUDGET_MS = 8_000;
const MAX_CASES_PER_REQUEST = 4;

export async function POST(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { runId } = await context.params;
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { ownerId: user.id } },
    select: { id: true },
  });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const started = Date.now();
  let steps = 0;
  let last = await stepRun(runId);
  steps += 1;
  while (
    last.status !== "COMPLETE" &&
    last.status !== "FAILED" &&
    steps < MAX_CASES_PER_REQUEST &&
    Date.now() - started < STEP_BUDGET_MS
  ) {
    const before = last.done;
    last = await stepRun(runId);
    steps += 1;
    if (last.done === before && last.status !== "COMPLETE" && last.status !== "FAILED") break;
  }
  return NextResponse.json(last);
}
