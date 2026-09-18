import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ runId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { runId } = await context.params;
  const run = await prisma.run.findFirst({
    where: { id: runId, project: { ownerId: user.id } },
    include: { project: true },
  });
  if (!run?.fixBrief) return NextResponse.json({ error: "No Fix Brief yet" }, { status: 404 });
  const filename = `fix-brief-${run.project.clientName.replace(/\s+/g, "-").toLowerCase()}.md`;
  return new NextResponse(run.fixBrief, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
