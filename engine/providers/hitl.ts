import fs from "node:fs";
import path from "node:path";
import { ensureDir, writeJsonAtomic } from "../core/paths.js";
import type { GenerateClipContext, GenerateClipResult, VideoProviderAdapter } from "./types.js";

export class HitlPauseError extends Error {
  constructor(public readonly hitlBriefPath: string) {
    super(`Shot paused for HITL Web Bridge upload. Brief exported to ${hitlBriefPath}`);
    this.name = "HitlPauseError";
  }
}

export const hitlAdapter: VideoProviderAdapter = {
  id: "hitl",
  supportsI2v: true,

  estimateCostUsd(): number {
    return 0;
  },

  async generateClip(ctx: GenerateClipContext): Promise<GenerateClipResult> {
    const shotDir = path.dirname(ctx.outVideoPath);
    ensureDir(shotDir);
    const briefPath = path.join(shotDir, "hitl-brief.json");

    writeJsonAtomic(briefPath, {
      shotId: ctx.shot.id,
      version: ctx.version,
      brand: ctx.brand.name,
      aspectRatio: ctx.bible.aspectRatio,
      targetDurationSec: ctx.shot.targetDurationSec,
      prompt: ctx.shot.prompt,
      negativePrompt: ctx.bible.negativePrompt,
      anchorFramePath: ctx.anchorFramePath ?? null,
      expectedUploadTarget: ctx.outVideoPath,
      instructions:
        "Generate this clip in Google Flow / Higgsfield / OpenArt Web UI and ingest via `pnpm fg hitl ingest <projectId> <shotId> --file <path.mp4>` or Studio dropzone.",
    });

    throw new HitlPauseError(briefPath);
  },
};

export function copyHitlClip(sourceMp4Path: string, destVideoPath: string): void {
  if (!fs.existsSync(sourceMp4Path)) {
    throw new Error(`HITL clip not found: ${sourceMp4Path}`);
  }
  ensureDir(path.dirname(destVideoPath));
  fs.copyFileSync(sourceMp4Path, destVideoPath);
}
