import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { getProjectRecord, saveProjectRecord } from "@/lib/server/jobStore";
import { generateSceneVisual } from "@/lib/server/visuals";
import { VideoProject, VideoScene, VideoSettings } from "@/types/video";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const existing = await getProjectRecord(id);

  const scenes: VideoScene[] = body.scenes || existing?.scenes || [];
  const settings: VideoSettings | undefined = body.settings || existing?.settings;
  const sceneId: string | undefined = body.sceneId;

  if (!sceneId || !settings || scenes.length === 0) {
    return NextResponse.json({ error: "Missing sceneId or scenes." }, { status: 400 });
  }

  const targetScene = scenes.find((s) => s.id === sceneId);
  if (!targetScene) {
    return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  }

  const previewDir = path.join(process.cwd(), "public", "renders", "scenes", id);
  const imgPath = await generateSceneVisual(
    targetScene.visualPrompt,
    settings.format,
    targetScene.index,
    previewDir
  );
  const relUrl = `/renders/scenes/${id}/${path.basename(imgPath)}`;

  const nextScenes = scenes.map((s) =>
    s.id === sceneId ? { ...s, mediaUrl: relUrl, mediaType: "image" as const } : s
  );

  const updated: VideoProject = {
    ...(existing ?? {
      id,
      userId: "local-user",
      title: "Edited Video",
      prompt: "",
      hook: "",
      fullScript: nextScenes.map((s) => s.narration).join(" "),
      settings,
      scenes: nextScenes,
      captions: [],
      status: "completed",
      progress: 100,
      statusMessage: "Scene updated",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    scenes: nextScenes,
    updatedAt: new Date().toISOString(),
  };

  await saveProjectRecord(updated);
  return NextResponse.json({ project: updated });
}
