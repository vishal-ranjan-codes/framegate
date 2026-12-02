import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getWorkspaceRoot, isVercelShowcaseMode } from "@/lib/storage";

const ALLOWED_ROOTS = new Set(["brands", "projects", "shared"]);

const MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

export async function GET(req: NextRequest) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "Use /showcase/... static paths in Vercel Showcase Mode." },
      { status: 400 },
    );
  }

  const relPath = req.nextUrl.searchParams.get("path");
  if (!relPath) {
    return NextResponse.json({ error: "Missing path parameter." }, { status: 400 });
  }

  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const topSegment = normalized.split("/")[0];
  if (!ALLOWED_ROOTS.has(topSegment)) {
    return NextResponse.json({ error: "Access denied outside brands/projects/shared." }, { status: 403 });
  }

  const root = getWorkspaceRoot();
  const allowedBase = path.resolve(root, topSegment);
  const targetPath = path.resolve(root, normalized);

  if (
    targetPath !== allowedBase &&
    !targetPath.startsWith(`${allowedBase}${path.sep}`)
  ) {
    return NextResponse.json({ error: "Path traversal blocked." }, { status: 403 });
  }

  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    return NextResponse.json({ error: "Media file not found." }, { status: 404 });
  }

  const stat = fs.statSync(targetPath);
  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

  const rangeHeader = req.headers.get("range");
  if (rangeHeader && ext === ".mp4") {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start >= stat.size || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      const chunkSize = end - start + 1;
      const fd = fs.openSync(targetPath, "r");
      const buffer = Buffer.alloc(chunkSize);
      try {
        fs.readSync(fd, buffer, 0, chunkSize, start);
      } finally {
        fs.closeSync(fd);
      }
      return new NextResponse(buffer, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunkSize),
          "Content-Type": contentType,
          "Cache-Control": "no-store",
        },
      });
    }
  }

  const fileBuffer = fs.readFileSync(targetPath);
  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    },
  });
}
