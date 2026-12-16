import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { getProjectRecord, saveProjectRecord } from "@/lib/server/jobStore";
import { VideoSettingsSchema } from "@/lib/server/validation";
import { generateSceneVisual } from "@/lib/server/visuals";
import { generateVoiceover } from "@/lib/server/tts";
import { buildCaptionCues, writeAssSubtitles } from "@/lib/server/captions";
import { renderFinalMp4 } from "@/lib/server/renderer";
import { FORMAT_OPTIONS, STRICT_MAX_DURATION_SEC, VideoProject } from "@/types/video";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const incoming: VideoProject | undefined = body.project;
  const existing = await getProjectRecord(id);
  const project = incoming || existing;

  if (!project) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  const check = VideoSettingsSchema.safeParse(project.settings);
  if (!check.success) {
    return NextResponse.json(
      { error: check.error.issues[0]?.message || "Invalid settings." },
      { status: 400 }
    );
  }

  const workDir = path.join(process.cwd(), ".tmp_renders", `${id}-rerender`);
  const publicOutPath = path.join(process.cwd(), "public", "renders", `${id}.mp4`);

  try {
    const totalDur = Math.min(
      STRICT_MAX_DURATION_SEC,
      Math.max(1, project.settings.durationSec)
    );
    const fullScript = project.scenes.map((s) => s.narration).join(" ");

    const sceneImagePaths: string[] = [];
    for (let i = 0; i < project.scenes.length; i++) {
      const imgPath = await generateSceneVisual(
        project.scenes[i].visualPrompt,
        project.settings.format,
        i + 1,
        workDir
      );
      sceneImagePaths.push(imgPath);
    }

    const tts = await generateVoiceover(
      fullScript,
      project.settings.language,
      project.settings.voiceGender,
      project.settings.voiceSpeed,
      totalDur,
      workDir
    );

    const cues = await buildCaptionCues(tts.vttPath, project.scenes, totalDur);
    const fmt = FORMAT_OPTIONS.find((f) => f.value === project.settings.format);
    const assPath = await writeAssSubtitles(
      cues,
      project.settings,
      fmt?.width ?? 1080,
      fmt?.height ?? 1920,
      workDir
    );

    const { actualDurationSec } = await renderFinalMp4({
      scenes: project.scenes,
      sceneImagePaths,
      voiceoverPath: tts.audioPath,
      assPath,
      settings: project.settings,
      workDir,
      outputMp4Path: publicOutPath,
    });

    const updated: VideoProject = {
      ...project,
      fullScript,
      captions: cues,
      status: "completed",
      progress: 100,
      statusMessage: "Re-rendered successfully!",
      videoUrl: `/api/videos/${id}/file?v=${Date.now()}`,
      actualDurationSec,
      updatedAt: new Date().toISOString(),
    };

    await saveProjectRecord(updated);
    return NextResponse.json({ project: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Re-render failed." },
      { status: 500 }
    );
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
