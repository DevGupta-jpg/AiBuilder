import path from "path";
import fs from "fs/promises";
import os from "os";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

async function bundleExists(dir) {
  try {
    await fs.access(path.join(dir, "index.html"));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const propsPath = process.argv[2];
  const outputPath = process.argv[3];

  if (!propsPath || !outputPath) {
    console.error("Usage: node scripts/render-remotion.mjs <props.json> <out.mp4>");
    process.exit(1);
  }

  const rawProps = await fs.readFile(propsPath, "utf8");
  const inputProps = JSON.parse(rawProps);

  const entryPoint = path.resolve(process.cwd(), "src", "remotion", "index.ts");
  const prebundledDir = path.resolve(process.cwd(), "remotion-bundle");
  const fallbackBundleDir = path.resolve(process.cwd(), ".tmp_renders", "remotion-bundle");

  let serveUrl;
  if (process.env.REMOTION_REBUILD !== "1" && (await bundleExists(prebundledDir))) {
    serveUrl = prebundledDir;
  } else if (process.env.REMOTION_REBUILD !== "1" && (await bundleExists(fallbackBundleDir))) {
    serveUrl = fallbackBundleDir;
  } else {
    await fs.mkdir(fallbackBundleDir, { recursive: true });
    serveUrl = await bundle({
      entryPoint,
      outDir: fallbackBundleDir,
    });
  }

  const composition = await selectComposition({
    serveUrl,
    id: "ExplainerVideo",
    inputProps,
  });

  const isLowMemory =
    os.totalmem() < 1.5 * 1024 * 1024 * 1024 || Boolean(process.env.RENDER);

  let lastLoggedPct = -1;

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
    pixelFormat: "yuv420p",
    imageFormat: "jpeg",
    jpegQuality: 85,
    crf: isLowMemory ? 25 : 22,
    scale: isLowMemory ? 0.6667 : 1,
    concurrency: isLowMemory ? 1 : 2,
    disallowParallelEncoding: isLowMemory,
    chromiumOptions: {
      gl: "swangle",
      flags: {
        "disable-dev-shm-usage": true,
        "no-sandbox": true,
        "disable-gpu": true,
      },
    },
    onProgress: ({ progress, renderedFrames, renderEstimatedTime }) => {
      const pct = Math.min(99, Math.max(0, Math.round(progress * 100)));
      if (pct !== lastLoggedPct) {
        lastLoggedPct = pct;
        const etaSec = Math.max(1, Math.round((renderEstimatedTime || 0) / 1000));
        console.log(
          `REMOTION_PROGRESS:${pct}:${renderedFrames}:${composition.durationInFrames}:${etaSec}`
        );
      }
    },
  });

  console.log("REMOTION_RENDER_OK:", outputPath);
}

main().catch((err) => {
  console.error("REMOTION_RENDER_FAILED:", err);
  process.exit(1);
});
