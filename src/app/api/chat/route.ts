import { NextRequest, NextResponse } from "next/server";
import { runConversationalTurn } from "@/lib/server/chatAssistant";
import { z } from "zod";

export const maxDuration = 60;

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty.").max(4000),
  history: z.array(z.any()).default([]),
  activeScript: z.any().optional(),
  activeVideo: z.any().optional(),
  preferences: z.any().optional(),
  forceGenerateVideo: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid chat request." },
        { status: 400 }
      );
    }

    const result = await runConversationalTurn(parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Unable to process your message right now. Please try again." },
      { status: 500 }
    );
  }
}
