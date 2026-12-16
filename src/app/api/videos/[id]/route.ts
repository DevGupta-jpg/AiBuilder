import { NextRequest, NextResponse } from "next/server";
import { cancelJob, getProjectRecord, saveProjectRecord } from "@/lib/server/jobStore";
import { VideoSettingsSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const workerUrl = process.env.VIDEO_WORKER_URL?.replace(/\/$/, "");
  if (workerUrl) {
    const r = await fetch(`${workerUrl}/api/videos/${encodeURIComponent(id)}`);
    const d = await r.json().catch(() => ({}));
    return NextResponse.json(d, { status: r.status });
  }
  const project = await getProjectRecord(id);
  if (!project) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }
  return NextResponse.json({ project });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await getProjectRecord(id);
  if (!existing) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    if (body.action === "cancel") {
      cancelJob(id);
      const cancelled = {
        ...existing,
        status: "cancelled" as const,
        statusMessage: "Generation cancelled.",
        updatedAt: new Date().toISOString(),
      };
      await saveProjectRecord(cancelled);
      return NextResponse.json({ project: cancelled });
    }

    if (body.settings) {
      const check = VideoSettingsSchema.safeParse(body.settings);
      if (!check.success) {
        return NextResponse.json(
          { error: check.error.issues[0]?.message || "Invalid settings." },
          { status: 400 }
        );
      }
    }

    const updated = {
      ...existing,
      ...(typeof body.title === "string" ? { title: body.title.slice(0, 100) } : {}),
      ...(Array.isArray(body.scenes) ? { scenes: body.scenes } : {}),
      ...(typeof body.fullScript === "string" ? { fullScript: body.fullScript } : {}),
      ...(body.settings ? { settings: body.settings } : {}),
      updatedAt: new Date().toISOString(),
    };

    await saveProjectRecord(updated);
    return NextResponse.json({ project: updated });
  } catch {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }
}
