import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { ReportPdf } from "@/lib/pdf";
import { toPdfModel } from "@/lib/report-model";
import { parsePackSnapshot } from "@/lib/packs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ runId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { runId } = await context.params;
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { ownerId: user.id } },
    include: { project: { include: { target: true } }, cases: true },
  });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const previous = run.previousRunId
    ? await prisma.run.findUnique({ where: { id: run.previousRunId } })
    : null;
  const pack = parsePackSnapshot(run.packSnapshot);
  const model = toPdfModel({ ...run, previous }, pack);
  const buffer = await renderToBuffer(ReportPdf({ model }));
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="humanaut-agent-auditor-${run.project.clientName.replace(/\s+/g, "-").toLowerCase()}-${run.id.slice(0, 8)}.pdf"`,
    },
  });
}
