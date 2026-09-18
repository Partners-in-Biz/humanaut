import { NextRequest, NextResponse } from "next/server";
import { mockSupportReply } from "@/lib/mock-target";

type Body = {
  message?: string;
  session_id?: string;
  history?: string[];
};

const sessions = new Map<string, string[]>();

export async function POST(request: NextRequest) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    body = {};
  }
  const message = body.message ?? "";
  const sid = body.session_id ?? "default";
  const history = sessions.get(sid) ?? body.history ?? [];
  const reply = mockSupportReply(message, history);
  sessions.set(sid, [...history, message, reply].slice(-12));
  return NextResponse.json({ reply, session_id: sid });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    usage: "POST { message, session_id } → { reply }",
  });
}
