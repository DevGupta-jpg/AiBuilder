import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import fsp from "fs/promises";
import { getRenderOutputPath } from "@/lib/server/runtimeCapabilities";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  // Sanitize ID to prevent path traversal
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  const workerUrl = process.env.VIDEO_WORKER_URL?.replace(/\/$/, "");
  if (workerUrl) {
    const dl = req.nextUrl.searchParams.get("download") === "1" ? "?download=1" : "";
    return NextResponse.redirect(`${workerUrl}/api/videos/${safeId}/file${dl}`);
  }

  const filePath = getRenderOutputPath(safeId);

  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return NextResponse.json({ error: "Rendered video not found." }, { status: 404 });
  }

  const fileSize = stat.size;
  const isDownload = req.nextUrl.searchParams.get("download") === "1";
  const rangeHeader = req.headers.get("range");

  const baseHeaders: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
    ...(isDownload
      ? { "Content-Disposition": `attachment; filename="${safeId}.mp4"` }
      : { "Content-Disposition": `inline; filename="${safeId}.mp4"` }),
  };

  if (rangeHeader) {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(fileSize - 1, Number(match[2])) : fileSize - 1;
      if (start >= fileSize || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const stream = fs.createReadStream(filePath, { start, end });
      const webStream = new ReadableStream({
        start(controller) {
          stream.on("data", (chunk) => controller.enqueue(chunk));
          stream.on("end", () => controller.close());
          stream.on("error", (err) => controller.error(err));
        },
        cancel() {
          stream.destroy();
        },
      });

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Content-Length": String(chunkSize),
        },
      });
    }
  }

  const stream = fs.createReadStream(filePath);
  const webStream = new ReadableStream({
    start(controller) {
      stream.on("data", (chunk) => controller.enqueue(chunk));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}
