import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { assertSafeSlug, runLocalFgCommand } from "@/lib/fg-runner";
import { getWorkspaceRoot, isVercelShowcaseMode } from "@/lib/storage";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; shotId: string }> },
) {
  if (isVercelShowcaseMode()) {
    return NextResponse.json(
      { error: "HITL upload is disabled in Vercel Showcase Mode." },
      { status: 403 },
    );
  }

  try {
    const { projectId, shotId } = await context.params;
    assertSafeSlug(projectId, "projectId");
    assertSafeSlug(shotId, "shotId");

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing .mp4 file field." }, { status: 400 });
    }

    const tmpDir = path.join(getWorkspaceRoot(), "projects", projectId, "artifacts", "tmp");
    fs.mkdirSync(tmpDir, { recursive: true });
    const safeName = `${shotId}-hitl-${Date.now()}.mp4`;
    const tmpPath = path.join(tmpDir, safeName);
    const bytes = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(tmpPath, bytes);

    try {
      const ingestRes = runLocalFgCommand(["hitl", "ingest", projectId, shotId, "--file", tmpPath]);
      if (!ingestRes.ok) {
        return NextResponse.json(ingestRes, { status: 400 });
      }
      const inspectRes = runLocalFgCommand(["inspect", projectId, shotId]);
      return NextResponse.json({
        ok: inspectRes.ok,
        ingest: ingestRes.stdout,
        inspect: inspectRes.stdout,
        stderr: inspectRes.stderr,
      });
    } finally {
      if (fs.existsSync(tmpPath)) {
        fs.rmSync(tmpPath, { force: true });
      }
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to ingest HITL clip" },
      { status: 400 },
    );
  }
}
