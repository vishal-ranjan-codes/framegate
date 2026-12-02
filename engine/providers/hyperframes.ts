import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureDir, getRepoRoot, getSharedDir } from "../core/paths.js";
import { getFfmpegBin, getFfprobeBin, renderBrandedCardMp4 } from "../media/ffmpeg.js";
import type { GenerateClipContext, GenerateClipResult, VideoProviderAdapter } from "./types.js";

/**
 * Copies ffmpeg-static / ffprobe-static binaries to a trusted temp folder outside
 * `node_modules` so HyperFrames security checks accept them on Windows.
 */
function ensureTrustedFfBinDir(): string {
  const dir = path.join(os.tmpdir(), "framegate-ffbin");
  ensureDir(dir);
  const ext = process.platform === "win32" ? ".exe" : "";
  const ffmpegDest = path.join(dir, `ffmpeg${ext}`);
  const ffprobeDest = path.join(dir, `ffprobe${ext}`);
  if (!fs.existsSync(ffmpegDest)) {
    fs.copyFileSync(getFfmpegBin(), ffmpegDest);
  }
  if (!fs.existsSync(ffprobeDest)) {
    fs.copyFileSync(getFfprobeBin(), ffprobeDest);
  }
  return dir;
}

export function buildHyperframesEnv(): NodeJS.ProcessEnv {
  const binDir = ensureTrustedFfBinDir();
  const delimiter = process.platform === "win32" ? ";" : ":";
  const currentPath = process.env.Path ?? process.env.PATH ?? "";
  const merged = [binDir, currentPath].filter(Boolean).join(delimiter);
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.Path;
  delete env.PATH;
  env[process.platform === "win32" ? "Path" : "PATH"] = merged;
  return env;
}

export function renderHyperframesComposition(opts: {
  templateHtmlPath: string;
  tokensCssPath: string;
  workDir: string;
  outPath: string;
  width: number;
  height: number;
  durationSec: number;
  replacements: Record<string, string>;
  hybridVideoPath?: string;
}): { usedHyperframes: boolean } {
  ensureDir(opts.workDir);
  ensureDir(path.dirname(opts.outPath));

  let html = fs.readFileSync(opts.templateHtmlPath, "utf8");
  for (const [k, v] of Object.entries(opts.replacements)) {
    html = html.replaceAll(`{{${k}}}`, v);
  }
  html = html
    .replaceAll('data-width="1080"', `data-width="${opts.width}"`)
    .replaceAll('data-height="1920"', `data-height="${opts.height}"`)
    .replaceAll('data-duration="3"', `data-duration="${opts.durationSec}"`);

  if (opts.hybridVideoPath && fs.existsSync(opts.hybridVideoPath)) {
    fs.copyFileSync(opts.hybridVideoPath, path.join(opts.workDir, "clip.mp4"));
    const videoTag = `<video class="clip" src="./clip.mp4" data-start="0" data-duration="${opts.durationSec}" data-track-index="0" muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;"></video>`;
    html = html.replace("<!-- {{HYBRID_VIDEO_SLOT}} -->", videoTag);
  }

  fs.copyFileSync(opts.tokensCssPath, path.join(opts.workDir, "tokens.css"));
  const indexHtmlPath = path.join(opts.workDir, "index.html");
  fs.writeFileSync(indexHtmlPath, html, "utf8");

  const res = spawnSync(
    "npx",
    ["--yes", "hyperframes", "render", ".", "--output", opts.outPath, "--quality", "draft"],
    {
      cwd: opts.workDir,
      encoding: "utf8",
      shell: process.platform === "win32",
      env: buildHyperframesEnv(),
      timeout: 90_000,
    },
  );

  if (res.status === 0 && fs.existsSync(opts.outPath)) {
    return { usedHyperframes: true };
  }
  return { usedHyperframes: false };
}

export const hyperframesAdapter: VideoProviderAdapter = {
  id: "hyperframes",
  supportsI2v: false,

  estimateCostUsd(): number {
    return 0;
  },

  async generateClip(ctx: GenerateClipContext): Promise<GenerateClipResult> {
    ensureDir(path.dirname(ctx.outVideoPath));
    const dims = ctx.bible.aspectRatio === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };
    const templateId = ctx.shot.templateId ?? "intro-card";
    const templateHtml = path.join(
      getSharedDir(getRepoRoot()),
      "templates",
      templateId,
      "index.html",
    );
    const tokensCss = path.join(ctx.projectDir, "brand-snapshot", "tokens.css");
    const workDir = path.join(ctx.projectDir, "overlays", `${ctx.shot.id}-v${ctx.version}`);

    if (fs.existsSync(templateHtml) && fs.existsSync(tokensCss)) {
      const { usedHyperframes } = renderHyperframesComposition({
        templateHtmlPath: templateHtml,
        tokensCssPath: tokensCss,
        workDir,
        outPath: ctx.outVideoPath,
        width: dims.w,
        height: dims.h,
        durationSec: ctx.shot.targetDurationSec,
        replacements: {
          BRAND_NAME: ctx.brand.name,
          HEADLINE: ctx.shot.overlayText ?? ctx.brand.tagline,
          SUBLINE: ctx.shot.title,
        },
      });
      if (usedHyperframes) {
        return {
          videoPath: ctx.outVideoPath,
          costUsd: 0,
          modelId: `hyperframes:${templateId}`,
          note: "Rendered locally via HyperFrames ($0)",
        };
      }
    }

    // Automatic deterministic FFmpeg fallback (OQ-C)
    renderBrandedCardMp4({
      outPath: ctx.outVideoPath,
      width: dims.w,
      height: dims.h,
      durationSec: ctx.shot.targetDurationSec,
      bgHex: ctx.brand.palette.bg,
      primaryHex: ctx.brand.palette.primary,
      textHex: ctx.brand.palette.text,
      headline: ctx.shot.overlayText ?? ctx.brand.name,
      subline: ctx.brand.tagline,
    });

    return {
      videoPath: ctx.outVideoPath,
      costUsd: 0,
      modelId: `ffmpeg-fallback:${templateId}`,
      note: "Rendered locally via FFmpeg fallback ($0)",
    };
  },
};
