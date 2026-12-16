import { NextRequest, NextResponse } from "next/server";
import {
  deleteConversationRecord,
  getConversationRecord,
  saveConversationRecord,
} from "@/lib/server/conversationStore";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const conversation = await getConversationRecord(id);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ conversation });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  if (!body.conversation) {
    return NextResponse.json({ error: "Missing conversation." }, { status: 400 });
  }
  await saveConversationRecord(body.conversation);
  return NextResponse.json({ conversation: body.conversation });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await deleteConversationRecord(id);
  return NextResponse.json({ ok: true });
}
