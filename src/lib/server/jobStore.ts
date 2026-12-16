import fs from "fs/promises";
import os from "os";
import path from "path";
import { FORMAT_OPTIONS, STRICT_MAX_DURATION_SEC, VideoProject, VideoScene } from "@/types/video";
import { getAdminDb, getAdminStorage } from "@/lib/firebaseAdmin";
import { generateScriptWithAI } from "./scriptGenerator";
import { generateSceneVisual } from "./visuals";
import { generateVoiceover } from "./tts";
import { buildCaptionCues, writeAssSubtitles } from "./captions";
import {
  probeDurationSec,
  renderFinalMp4,
  renderMotionVideoWithRemotion,
} from "./renderer";
import { planMotionScenes } from "./sceneDirector";
import { buildMasterAudioTrack } from "./audioMixer";
import { getRenderOutputPath, getTempWorkRoot } from "./runtimeCapabilities";

const globalForJobs = globalThis as unknown as {
  __aiVideoJobs?: Map<string, VideoProject>;
  __cancelledJobs?: Set<string>;
};
const jobsMap = globalForJobs.__aiVideoJobs ?? new Map<string, VideoProject>();
const cancelledJobs = globalForJobs.__cancelledJobs ?? new Set<string>();
globalForJobs.__aiVideoJobs = jobsMap;
globalForJobs.__cancelledJobs = cancelledJobs;

export function cancelJob(id: string): void {
  cancelledJobs.add(id);
}

function isJobCancelled(id: string): boolean {
  return cancelledJobs.has(id);
}

export async function saveProjectRecord(project: VideoProject): Promise<void> {
  jobsMap.set(project.id, project);
  const db = await getAdminDb();
  if (db) {
    try {
      await db.collection("videos").doc(project.id).set(project, { merge: true });
    } catch {
      // Do not fail pipeline if Firestore write fails
    }
  }
}

export async function getProjectRecord(id: string): Promise<VideoProject | null> {
  const mem = jobsMap.get(id);
  if (mem) return mem;

  const db = await getAdminDb();
  if (db) {
    try {
      const snap = await db.collection("videos").doc(id).get();
      if (snap.exists) {
        const data = snap.data() as VideoProject;
        jobsMap.set(id, data);
        return data;
      }
    } catch {
      // Ignore
    }
  }
  return null;
}

async function maybeUploadToFirebaseStorage(
  localPath: string,
  userId: string,
  videoId: string
): Promise<{ url?: string; storagePath?: string }> {
  const storage = await getAdminStorage();
  if (!storage) return {};

  try {
    const bucket = storage.bucket();
    const storagePath = `videos/${userId}/${videoId}.mp4`;
    await bucket.upload(localPath, {
      destination: storagePath,
      metadata: { contentType: "video/mp4" },
    });
    const file = bucket.file(storagePath);
    const [signedUrl] = await file.getSignedUrl({
      action: "read",
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    return { url: signedUrl, storagePath };
  } catch {
    return {};
  }
}

function rescaleScenesToAudioDuration(
  scenes: VideoScene[],
  audioSec: number
): { scenes: VideoScene[]; totalSec: number } {
  const target = Math.min(STRICT_MAX_DURATION_SEC, Math.max(2, Math.ceil(audioSec + 0.6)));
  const currentTotal = Math.max(1, scenes.reduce((a, s) => a + s.durationSec, 0));

  let allocated = 0;
  const updated = scenes.map((s, idx) => {
    const isLast = idx === scenes.length - 1;
    const raw = (s.durationSec / currentTotal) * target;
    const dur = isLast
      ? Math.max(1, target - allocated)
      : Math.max(1, Math.round(raw));
    allocated += dur;
    return { ...s, durationSec: dur };
  });

  return { scenes: updated, totalSec: target };
}

export async function runVideoPipeline(
  initialProject: VideoProject,
  options?: { providedScript?: string }
): Promise<void> {
  let project: VideoProject = { ...initialProject };
  const workDir = path.join(getTempWorkRoot(), project.id);
  const publicOutPath = getRenderOutputPath(project.id);

  const update = async (patch: Partial<VideoProject>) => {
    project = {
      ...project,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectRecord(project);
  };

  const checkCancelled = async (): Promise<boolean> => {
    if (!isJobCancelled(project.id)) return false;
    await update({
      status: "cancelled",
      statusMessage: "Generation cancelled.",
    });
    return true;
  };

  const isLowMemory =
    os.totalmem() < 1.5 * 1024 * 1024 * 1024 || Boolean(process.env.RENDER);
  const fps = isLowMemory ? 24 : 30;
  const startedAt = initialProject.startedAt || new Date().toISOString();

  try {
    // 1. Understanding your idea
    await update({
      status: "understanding_prompt",
      progress: 10,
      startedAt,
      etaSeconds: isLowMemory ? 75 : 35,
      statusMessage: "Understanding your idea and detecting language...",
    });
    if (await checkCancelled()) return;

    // 2. Writing the script (or preserving user-provided script)
    await update({
      status: "writing_script",
      progress: 22,
      statusMessage: options?.providedScript
        ? "Preparing your script without altering your words..."
        : "Writing natural script in detected language...",
    });
    const script = await generateScriptWithAI(project.prompt, project.settings, {
      providedScript: options?.providedScript,
      requestedMaxSec: project.settings.autoDuration
        ? undefined
        : project.settings.durationSec,
    });
    if (await checkCancelled()) return;

    // 3. Planning scenes
    await update({
      status: "planning_scenes",
      progress: 34,
      statusMessage: `Planning ${script.scenes.length} animated motion scenes (~${script.estimatedDurationSec}s)...`,
      title: script.title,
      hook: script.hook,
      scenes: script.scenes,
      fullScript: script.fullScript,
      detectedLanguage: script.detectedLanguage,
      scriptSource: script.scriptSource,
      settings: {
        ...project.settings,
        language: script.detectedLanguage === "en" ? "en" : "hi",
        durationSec: script.estimatedDurationSec,
      },
    });
    if (await checkCancelled()) return;

    // 4. Creating voiceover first so all motion timing & captions match real speech
    await update({
      status: "creating_voiceover",
      progress: 48,
      statusMessage: `Synthesizing ${
        project.settings.language === "hi" ? "Hindi" : "English"
      } narration...`,
    });
    const tts = await generateVoiceover(
      script.fullScript,
      project.settings.language,
      project.settings.voiceGender,
      project.settings.voiceSpeed,
      script.estimatedDurationSec,
      workDir
    );
    if (await checkCancelled()) return;

    let effectiveScenes = script.scenes;
    let effectiveDurationSec = script.estimatedDurationSec;
    if (!tts.usedFallback) {
      const spokenSec = await probeDurationSec(tts.audioPath).catch(() => 0);
      if (spokenSec >= 2) {
        const rescaled = rescaleScenesToAudioDuration(script.scenes, spokenSec);
        effectiveScenes = rescaled.scenes;
        effectiveDurationSec = rescaled.totalSec;
      }
    }

    const effectiveSettings = {
      ...project.settings,
      durationSec: Math.min(STRICT_MAX_DURATION_SEC, effectiveDurationSec),
    };

    // 5. Generating motion-graphics plan & visual assets
    await update({
      status: "generating_visuals",
      progress: 62,
      etaSeconds: isLowMemory ? 60 : 28,
      statusMessage: "Designing kinetic typography, device mockups & scene visuals...",
      scenes: effectiveScenes,
      settings: effectiveSettings,
    });
    const motionPlan = await planMotionScenes(
      effectiveScenes,
      script.title,
      effectiveSettings,
      fps
    );

    // Fetch visuals only where template uses visual_kinetic_card (saves time & avoids random filler)
    const fallbackImagesForLegacy: string[] = [];
    for (let i = 0; i < motionPlan.motionScenes.length; i++) {
      if (await checkCancelled()) return;
      const ms = motionPlan.motionScenes[i];
      if (ms.template === "visual_kinetic_card") {
        const imgPath = await generateSceneVisual(
          effectiveScenes[i].visualPrompt,
          effectiveSettings.format,
          i + 1,
          workDir
        );
        ms.imageSrc = imgPath;
        fallbackImagesForLegacy.push(imgPath);
      }
    }

    // 6. Synchronizing captions & mixing SFX + ducked music
    await update({
      status: "creating_captions",
      progress: 76,
      statusMessage: "Synchronizing captions, sound effects & background music...",
    });
    const cues = await buildCaptionCues(
      tts.vttPath,
      effectiveScenes,
      effectiveSettings.durationSec
    );
    await update({ captions: cues });
    if (await checkCancelled()) return;

    const masterAudioPath = await buildMasterAudioTrack({
      voiceoverPath: tts.audioPath,
      scenes: motionPlan.motionScenes,
      musicTrack: effectiveSettings.musicTrack,
      musicVolume: effectiveSettings.musicVolume,
      durationSec: effectiveSettings.durationSec,
      fps,
      workDir,
    });

    // 7. Rendering animated MP4 via Remotion + FFmpeg
    const totalFrames = motionPlan.motionScenes.reduce(
      (a, s) => a + s.durationInFrames,
      0
    );
    await update({
      status: "rendering_video",
      progress: 82,
      renderedFrames: 0,
      totalFrames,
      etaSeconds: isLowMemory ? 55 : 22,
      statusMessage: `Rendering ${effectiveSettings.durationSec}s motion-graphics MP4...`,
    });

    let lastProgressWrite = 0;
    let actualDurationSec: number;
    try {
      const remotionRes = await renderMotionVideoWithRemotion({
        title: script.title,
        motionScenes: motionPlan.motionScenes,
        captions: cues,
        accentColor: motionPlan.accentColor,
        tickerText: motionPlan.tickerText,
        diagonalTickerText: motionPlan.diagonalTickerText,
        masterAudioPath,
        settings: effectiveSettings,
        fps,
        workDir,
        outputMp4Path: publicOutPath,
        onRenderProgress: ({ pct, renderedFrames, totalFrames: tf, etaSec }) => {
          const now = Date.now();
          if (now - lastProgressWrite < 1200 && pct < 98) return;
          lastProgressWrite = now;
          const mappedProgress = Math.min(99, 82 + Math.round((pct / 100) * 17));
          void update({
            status: "rendering_video",
            progress: mappedProgress,
            renderedFrames,
            totalFrames: tf || totalFrames,
            etaSeconds: Math.max(2, etaSec),
            statusMessage: `Rendering frames (${renderedFrames}/${tf || totalFrames})...`,
          });
        },
      });
      actualDurationSec = remotionRes.actualDurationSec;
    } catch (remotionErr) {
      console.warn("Remotion render failed, using fast FFmpeg fallback:", remotionErr);
      await update({
        status: "rendering_video",
        progress: 90,
        etaSeconds: 12,
        statusMessage: "Using fast FFmpeg encoder to finalize your MP4...",
      });
      while (fallbackImagesForLegacy.length < effectiveScenes.length) {
        const idx = fallbackImagesForLegacy.length;
        const imgPath = await generateSceneVisual(
          effectiveScenes[idx].visualPrompt,
          effectiveSettings.format,
          idx + 1,
          workDir
        );
        fallbackImagesForLegacy.push(imgPath);
      }
      const fmt = FORMAT_OPTIONS.find((f) => f.value === effectiveSettings.format);
      const assPath = await writeAssSubtitles(
        cues,
        effectiveSettings,
        fmt?.width ?? 1080,
        fmt?.height ?? 1920,
        workDir
      );
      const fbRes = await renderFinalMp4({
        scenes: effectiveScenes,
        sceneImagePaths: fallbackImagesForLegacy,
        voiceoverPath: masterAudioPath,
        assPath,
        settings: effectiveSettings,
        workDir,
        outputMp4Path: publicOutPath,
      });
      actualDurationSec = fbRes.actualDurationSec;
    }

    if (await checkCancelled()) return;

    const fbUpload = await maybeUploadToFirebaseStorage(
      publicOutPath,
      project.userId,
      project.id
    );

    await update({
      status: "completed",
      progress: 100,
      statusMessage: `Video ready (${actualDurationSec}s)`,
      videoUrl: fbUpload.url || `/api/videos/${project.id}/file`,
      videoStoragePath: fbUpload.storagePath || `public/renders/${project.id}.mp4`,
      actualDurationSec,
    });
  } catch (err) {
    if (isJobCancelled(project.id)) return;
    await update({
      status: "failed",
      statusMessage: "Video generation failed.",
      errorMessage: err instanceof Error ? err.message : "Unknown rendering error.",
    });
  } finally {
    cancelledJobs.delete(project.id);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
