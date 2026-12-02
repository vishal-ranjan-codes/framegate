import fs from "node:fs";
import path from "node:path";
import {
  BrandKitSchema,
  ProductionBibleSchema,
  ProjectMetaSchema,
  type L1Check,
} from "../../studio/lib/domain/schemas.js";
import { appendRunEvent } from "../core/ledger-fs.js";
import { ensureDir, getProjectDir, getRepoRoot, getSharedDir, readJson, writeJsonAtomic } from "../core/paths.js";
import { readProjectShots } from "../core/project.js";
import { renderHyperframesComposition } from "../providers/hyperframes.js";
import { ensureSharedMusicBed } from "./audio.js";
import { concatAndMixCut, probeVideoL1, renderLowerThirdOverlayMp4 } from "./ffmpeg.js";

export interface AssembleResult {
  cutPath: string;
  l3Check: L1Check;
  clipCount: number;
}

/**
 * Assembles all sealed shots into `artifacts/final/cut.mp4`:
 * - Applies brand-tokenized lower-third overlays to `hybrid_overlay` shots
 * - Mixes original `shared/audio/pulse-bed.mp3` bed if `bible.audio.music === "shared_bed"`
 * - Runs L3 `ffprobe-static` verification on the final exported cut
 */
export function assembleProjectCut(
  projectId: string,
  root = getRepoRoot(),
): AssembleResult {
  const projectDir = getProjectDir(projectId, root);
  const meta = ProjectMetaSchema.parse(readJson<unknown>(path.join(projectDir, "project.json")));
  const bible = ProductionBibleSchema.parse(readJson<unknown>(path.join(projectDir, "bible.json")));
  const brand = BrandKitSchema.parse(
    readJson<unknown>(path.join(projectDir, "brand-snapshot", "brand.json")),
  );
  const shots = readProjectShots(projectId, root).sort((a, b) => a.order - b.order);

  const unsealed = shots.filter((s) => s.status !== "sealed");
  if (unsealed.length > 0) {
    throw new Error(
      `Cannot assemble cut: unsealed shots remain (${unsealed.map((s) => `${s.id}:${s.status}`).join(", ")}).`,
    );
  }

  const dims = bible.aspectRatio === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };
  const resolvedClips: string[] = [];

  for (const shot of shots) {
    const sealedAttempt =
      shot.attempts.find((a) => a.version === (shot.sealedVersion ?? shot.attempts.at(-1)?.version)) ??
      shot.attempts.at(-1);
    if (!sealedAttempt) {
      throw new Error(`Shot "${shot.id}" is sealed but missing attempt media.`);
    }
    const rawClipPath = path.isAbsolute(sealedAttempt.videoPath)
      ? sealedAttempt.videoPath
      : path.join(projectDir, sealedAttempt.videoPath);

    if (shot.kind === "hybrid_overlay" && shot.overlayText) {
      const overlayOut = path.join(
        projectDir,
        "artifacts",
        "shots",
        shot.id,
        `v${sealedAttempt.version}-overlay.mp4`,
      );
      const templateId = shot.templateId ?? "lower-third";
      const templateHtml = path.join(getSharedDir(root), "templates", templateId, "index.html");
      const tokensCss = path.join(projectDir, "brand-snapshot", "tokens.css");
      const clipProbe = probeVideoL1(rawClipPath, bible.aspectRatio, 0.5);
      const clipDur = clipProbe.durationSec > 0.5 ? clipProbe.durationSec : shot.targetDurationSec;

      let renderedViaHyperframes = false;
      if (fs.existsSync(templateHtml) && fs.existsSync(tokensCss)) {
        const res = renderHyperframesComposition({
          templateHtmlPath: templateHtml,
          tokensCssPath: tokensCss,
          workDir: path.join(projectDir, "overlays", `${shot.id}-hybrid`),
          outPath: overlayOut,
          width: dims.w,
          height: dims.h,
          durationSec: Number(clipDur.toFixed(2)),
          hybridVideoPath: rawClipPath,
          replacements: {
            BRAND_NAME: brand.name,
            HEADLINE: shot.overlayText,
            SUBLINE: shot.title,
          },
        });
        renderedViaHyperframes = res.usedHyperframes;
      }

      if (!renderedViaHyperframes) {
        renderLowerThirdOverlayMp4({
          inputVideoPath: rawClipPath,
          outPath: overlayOut,
          width: dims.w,
          height: dims.h,
          primaryHex: brand.palette.primary,
          bgHex: brand.palette.bg,
          textHex: brand.palette.text,
          label: shot.overlayText,
        });
      }
      resolvedClips.push(overlayOut);
    } else {
      resolvedClips.push(rawClipPath);
    }
  }

  const sunoBedPath = path.join(projectDir, "artifacts", "audio", "suno-bed.mp3");
  const audioBedPath =
    bible.audio.music === "none"
      ? undefined
      : bible.audio.music === "suno" && fs.existsSync(sunoBedPath)
        ? sunoBedPath
        : ensureSharedMusicBed(root);

  const narrationFile = path.join(projectDir, "artifacts", "audio", "narration.mp3");
  const narrationPath = fs.existsSync(narrationFile) ? narrationFile : undefined;

  const finalDir = path.join(projectDir, "artifacts", "final");
  ensureDir(finalDir);
  const cutPath = path.join(finalDir, "cut.mp4");

  concatAndMixCut({
    clipPaths: resolvedClips,
    audioBedPath,
    narrationPath,
    outPath: cutPath,
    width: dims.w,
    height: dims.h,
    targetDurationSec: bible.targetDurationSec,
  });

  const l3Check = probeVideoL1(cutPath, bible.aspectRatio, bible.targetDurationSec * 0.7);
  if (!l3Check.passed) {
    throw new Error(`L3 Assembly Verification failed: ${l3Check.errors.join("; ")}`);
  }

  writeJsonAtomic(path.join(projectDir, "project.json"), {
    ...meta,
    status: "assembled",
    updatedAt: new Date().toISOString(),
  });

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      actor: "editor",
      action: "assemble_cut",
      status: "assembled",
      details: {
        cutPath: path.relative(projectDir, cutPath),
        durationSec: l3Check.durationSec,
        clipCount: resolvedClips.length,
      },
    },
    root,
  );

  return { cutPath, l3Check, clipCount: resolvedClips.length };
}
