import { NextRequest, NextResponse } from "next/server";
import {
  listConversationRecords,
  saveConversationRecord,
} from "@/lib/server/conversationStore";
import { Conversation } from "@/types/chat";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") || "local-user";
  const conversations = await listConversationRecords(userId);
  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const conv = body.conversation as Conversation | undefined;
    if (!conv || !conv.id) {
      return NextResponse.json({ error: "Missing conversation payload." }, { status: 400 });
    }
    await saveConversationRecord(conv);
    return NextResponse.json({ conversation: conv });
  } catch {
    return NextResponse.json({ error: "Failed to save conversation." }, { status: 400 });
  }
}
