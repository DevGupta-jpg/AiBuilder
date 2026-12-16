import path from "path";
import fs from "fs/promises";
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
  const bundleOutDir = path.resolve(process.cwd(), ".tmp_renders", "remotion-bundle");
  await fs.mkdir(bundleOutDir, { recursive: true });

  const hasCache = await bundleExists(bundleOutDir);
  const serveUrl =
    hasCache && process.env.REMOTION_REBUILD !== "1"
      ? bundleOutDir
      : await bundle({
          entryPoint,
          outDir: bundleOutDir,
        });

  const composition = await selectComposition({
    serveUrl,
    id: "ExplainerVideo",
    inputProps,
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
    pixelFormat: "yuv420p",
    crf: 22,
    concurrency: 2,
  });

  console.log("REMOTION_RENDER_OK:", outputPath);
}

main().catch((err) => {
  console.error("REMOTION_RENDER_FAILED:", err);
  process.exit(1);
});
