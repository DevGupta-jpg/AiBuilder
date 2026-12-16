import path from "path";
import fs from "fs/promises";
import { bundle } from "@remotion/bundler";

async function main() {
  const entryPoint = path.resolve(process.cwd(), "src", "remotion", "index.ts");
  const outDir = path.resolve(process.cwd(), "remotion-bundle");
  await fs.mkdir(outDir, { recursive: true });
  await bundle({ entryPoint, outDir });
  console.log("REMOTION_PREBUNDLE_OK:", outDir);
}

main().catch((err) => {
  console.error("REMOTION_PREBUNDLE_FAILED:", err);
  process.exit(1);
});
