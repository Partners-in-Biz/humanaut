import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isSafeKey, readArtifact } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { key } = await context.params;
  const joined = key.join("/");
  if (!isSafeKey(joined)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const file = await readArtifact(joined);
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(file.body), {
    headers: {
      "content-type": file.contentType,
      "cache-control": "private, no-store",
    },
  });
}
