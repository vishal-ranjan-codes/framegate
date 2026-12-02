import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ffmpegStatic from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import type { L1Check } from "../../studio/lib/domain/schemas.js";
import { ensureDir } from "../core/paths.js";

export function getFfmpegBin(): string {
  if (typeof ffmpegStatic !== "string" || !fs.existsSync(ffmpegStatic)) {
    throw new Error("ffmpeg-static binary not found. Run pnpm rebuild ffmpeg-static.");
  }
  return ffmpegStatic;
}

export function getFfprobeBin(): string {
  if (!ffprobeStatic?.path || !fs.existsSync(ffprobeStatic.path)) {
    throw new Error("ffprobe-static binary not found.");
  }
  return ffprobeStatic.path;
}

function runBin(bin: string, args: string[]): { stdout: string; stderr: string; status: number } {
  const res = spawnSync(bin, args, {
    encoding: "utf8",
    shell: false,
    maxBuffer: 16 * 1024 * 1024,
  });
  return {
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    status: res.status ?? 1,
  };
}

/**
 * Runs deterministic L1 verification on a video file using ffprobe-static + ffmpeg-static.
 * L1 checks cannot be overridden by L4 Vision scores.
 */
export function probeVideoL1(
  videoPath: string,
  expectedAspectRatio: "9:16" | "16:9",
  targetDurationSec: number,
): L1Check {
  const errors: string[] = [];
  if (!fs.existsSync(videoPath)) {
    return {
      passed: false,
      durationSec: 0,
      width: 0,
      height: 0,
      aspectRatioOk: false,
      hasBlackFrames: false,
      errors: [`Video file missing: ${videoPath}`],
    };
  }

  const probe = runBin(getFfprobeBin(), [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,duration:format=duration",
    "-print_format",
    "json",
    videoPath,
  ]);

  if (probe.status !== 0) {
    return {
      passed: false,
      durationSec: 0,
      width: 0,
      height: 0,
      aspectRatioOk: false,
      hasBlackFrames: false,
      errors: [`ffprobe failed: ${probe.stderr || "invalid container"}`],
    };
  }

  const parsed = JSON.parse(probe.stdout) as {
    streams?: Array<{ width?: number; height?: number; duration?: string }>;
    format?: { duration?: string };
  };
  const stream = parsed.streams?.[0];
  if (!stream || !stream.width || !stream.height) {
    errors.push("No valid video stream found.");
  }

  const width = stream?.width ?? 0;
  const height = stream?.height ?? 0;
  const durationSec = Number(stream?.duration ?? parsed.format?.duration ?? 0);

  if (!Number.isFinite(durationSec) || durationSec < Math.max(0.8, targetDurationSec * 0.45)) {
    errors.push(
      `Duration ${durationSec.toFixed(2)}s too short for target ${targetDurationSec}s.`,
    );
  }

  const actualRatio = height > 0 ? width / height : 0;
  const targetRatio = expectedAspectRatio === "9:16" ? 9 / 16 : 16 / 9;
  const aspectRatioOk = actualRatio > 0 && Math.abs(actualRatio - targetRatio) <= 0.18;
  if (!aspectRatioOk) {
    errors.push(
      `Aspect ratio mismatch: got ${width}x${height}, expected ${expectedAspectRatio}.`,
    );
  }

  // Detect completely blank/corrupt black frames (>= 0.8s where >=98% pixels are near #000000)
  // Using pix_th=0.02 so dark-theme brand backgrounds (#090D16, #0B1020) are not false-positived.
  const blackCheck = runBin(getFfmpegBin(), [
    "-i",
    videoPath,
    "-vf",
    "blackdetect=d=0.8:pix_th=0.02:pic_th=0.98",
    "-an",
    "-f",
    "null",
    "-",
  ]);
  const blackMatches = Array.from(blackCheck.stderr.matchAll(/black_duration:([0-9.]+)/g));
  const totalBlackSec = blackMatches.reduce((acc, m) => acc + Number(m[1]), 0);
  const hasBlackFrames = durationSec > 0 && totalBlackSec / durationSec > 0.6;
  if (hasBlackFrames) {
    errors.push(`Detected excessive black frames (${totalBlackSec.toFixed(2)}s of ${durationSec.toFixed(2)}s).`);
  }

  return {
    passed: errors.length === 0,
    durationSec: Number(durationSec.toFixed(2)),
    width,
    height,
    aspectRatioOk,
    hasBlackFrames,
    errors,
  };
}

/**
 * Extracts start, mid, end, and final PNG keyframes for disjoint L4 Vision Critique
 * and I2V continuity anchoring.
 */
export function extractKeyframes(
  videoPath: string,
  outDir: string,
): { start: string; mid: string; end: string; last: string } {
  ensureDir(outDir);
  const ffmpeg = getFfmpegBin();

  const probe = runBin(getFfprobeBin(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-print_format",
    "json",
    videoPath,
  ]);
  const duration = Number(
    (JSON.parse(probe.stdout || "{}") as { format?: { duration?: string } }).format?.duration ?? 2,
  );
  const safeDur = Number.isFinite(duration) && duration > 0.4 ? duration : 2;

  const startPath = path.join(outDir, "start.png");
  const midPath = path.join(outDir, "mid.png");
  const endPath = path.join(outDir, "end.png");
  const lastPath = path.join(outDir, "last_frame.png");

  const targets: Array<[number, string]> = [
    [Math.min(0.15, safeDur * 0.1), startPath],
    [safeDur * 0.5, midPath],
    [Math.max(0, safeDur - 0.25), endPath],
  ];

  for (const [ts, target] of targets) {
    const res = runBin(ffmpeg, [
      "-y",
      "-ss",
      ts.toFixed(2),
      "-i",
      videoPath,
      "-frames:v",
      "1",
      "-q:v",
      "2",
      target,
    ]);
    if (res.status !== 0) {
      throw new Error(`Failed extracting keyframe ${target}: ${res.stderr}`);
    }
  }

  const lastRes = runBin(ffmpeg, [
    "-y",
    "-sseof",
    "-0.1",
    "-i",
    videoPath,
    "-update",
    "1",
    "-frames:v",
    "1",
    lastPath,
  ]);
  if (lastRes.status !== 0 && fs.existsSync(endPath)) {
    fs.copyFileSync(endPath, lastPath);
  }

  return { start: startPath, mid: midPath, end: endPath, last: lastPath };
}

/**
 * Synthesizes a 100% original royalty-free ambient music bed using ffmpeg lavfi
 * (warm harmonic chord + subtle rhythmic pulse) for offline-safe P0 audio.
 */
export function synthesizeAmbientBed(outPath: string, durationSec = 22): string {
  ensureDir(path.dirname(outPath));
  const res = runBin(getFfmpegBin(), [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=110:duration=${durationSec}`,
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=164.81:duration=${durationSec}`,
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=220:duration=${durationSec}`,
    "-filter_complex",
    `[0:a]volume=0.35[a0];[1:a]volume=0.25[a1];[2:a]volume=0.20[a2];[a0][a1][a2]amix=inputs=3:duration=longest,lowpass=f=750,tremolo=f=2.0:d=0.25,afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(1, durationSec - 1.5)}:d=1.5,volume=0.55`,
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    outPath,
  ]);
  if (res.status !== 0) {
    throw new Error(`Failed synthesizing ambient bed: ${res.stderr}`);
  }
  return outPath;
}

/**
 * Deterministic FFmpeg card renderer (used as fast fallback when HyperFrames CLI is unavailable).
 */
export function renderBrandedCardMp4(opts: {
  outPath: string;
  width: number;
  height: number;
  durationSec: number;
  bgHex: string;
  primaryHex: string;
  textHex: string;
  headline: string;
  subline?: string;
}): string {
  ensureDir(path.dirname(opts.outPath));
  const cleanHeadline = opts.headline.replace(/[:'\\]/g, "").slice(0, 44);
  const cleanSub = (opts.subline ?? "FrameGate Verified Cut").replace(/[:'\\]/g, "").slice(0, 56);
  const cardY = Math.round(opts.height * 0.34);
  const cardH = Math.round(opts.height * 0.30);
  const barY = cardY + 28;
  const titleY = cardY + Math.round(cardH * 0.38);
  const subY = cardY + Math.round(cardH * 0.65);

  const filter = [
    `drawbox=x=48:y=${cardY}:w=${opts.width - 96}:h=${cardH}:color=${opts.primaryHex}@0.18:t=fill`,
    `drawbox=x=48:y=${cardY}:w=${opts.width - 96}:h=${cardH}:color=${opts.primaryHex}:t=4`,
    `drawbox=x=96:y=${barY}:w=${opts.width - 192}:h=6:color=${opts.primaryHex}:t=fill`,
    `drawtext=text='${cleanHeadline}':fontcolor=${opts.textHex}:fontsize=${Math.round(opts.width * 0.058)}:x=(w-text_w)/2:y=${titleY}`,
    `drawtext=text='${cleanSub}':fontcolor=${opts.primaryHex}:fontsize=${Math.round(opts.width * 0.032)}:x=(w-text_w)/2:y=${subY}`,
  ].join(",");

  const res = runBin(getFfmpegBin(), [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${opts.bgHex}:s=${opts.width}x${opts.height}:r=30:d=${opts.durationSec}`,
    "-vf",
    filter,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    opts.outPath,
  ]);
  if (res.status !== 0) {
    throw new Error(`renderBrandedCardMp4 failed: ${res.stderr}`);
  }
  return opts.outPath;
}

/**
 * Deterministic FFmpeg lower-third overlay on top of an existing video clip.
 */
export function renderLowerThirdOverlayMp4(opts: {
  inputVideoPath: string;
  outPath: string;
  width: number;
  height: number;
  primaryHex: string;
  bgHex: string;
  textHex: string;
  label: string;
}): string {
  ensureDir(path.dirname(opts.outPath));
  const cleanLabel = opts.label.replace(/[:'\\]/g, "").slice(0, 46);
  const boxY = Math.round(opts.height * 0.78);
  const textY = boxY + 28;
  const filter = [
    `scale=${opts.width}:${opts.height}:force_original_aspect_ratio=increase`,
    `crop=${opts.width}:${opts.height}`,
    `setsar=1`,
    `drawbox=x=56:y=${boxY}:w=${opts.width - 112}:h=92:color=${opts.bgHex}@0.82:t=fill`,
    `drawbox=x=56:y=${boxY}:w=8:h=92:color=${opts.primaryHex}:t=fill`,
    `drawtext=text='${cleanLabel}':fontcolor=${opts.textHex}:fontsize=${Math.round(opts.width * 0.034)}:x=84:y=${textY}`,
  ].join(",");

  const res = runBin(getFfmpegBin(), [
    "-y",
    "-i",
    opts.inputVideoPath,
    "-vf",
    filter,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "copy",
    opts.outPath,
  ]);
  if (res.status !== 0) {
    throw new Error(`renderLowerThirdOverlayMp4 failed: ${res.stderr}`);
  }
  return opts.outPath;
}

function probeDurationSec(videoPath: string): number {
  const probe = runBin(getFfprobeBin(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-print_format",
    "json",
    videoPath,
  ]);
  const dur = Number(
    (JSON.parse(probe.stdout || "{}") as { format?: { duration?: string } }).format?.duration ?? 0,
  );
  return Number.isFinite(dur) ? dur : 0;
}

function buildConcatOrXfadeGraph(
  clipPaths: string[],
  width: number,
  height: number,
  xfadeSec: number,
): string {
  const scaleFilters: string[] = [];
  const concatInputs: string[] = [];

  clipPaths.forEach((_, idx) => {
    scaleFilters.push(
      `[${idx}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=30,setsar=1,format=yuv420p,settb=AVTB[v${idx}]`,
    );
    concatInputs.push(`[v${idx}]`);
  });

  if (xfadeSec > 0 && clipPaths.length >= 2) {
    const durations = clipPaths.map((clip) => probeDurationSec(clip));
    if (durations.every((d) => d >= 1.5)) {
      const xfadeSteps: string[] = [];
      let offset = 0;
      for (let i = 1; i < clipPaths.length; i++) {
        offset += durations[i - 1] - xfadeSec;
        const prev = i === 1 ? "[v0]" : `[xf${i - 1}]`;
        const next = i === clipPaths.length - 1 ? "[vout]" : `[xf${i}]`;
        const transition = i % 2 === 1 ? "fade" : "slideleft";
        xfadeSteps.push(
          `${prev}[v${i}]xfade=transition=${transition}:duration=${xfadeSec.toFixed(2)}:offset=${Math.max(0.1, offset).toFixed(3)}${next}`,
        );
      }
      return `${scaleFilters.join(";")};${xfadeSteps.join(";")}`;
    }
  }

  return `${scaleFilters.join(";")};${concatInputs.join("")}concat=n=${clipPaths.length}:v=1:a=0[vout]`;
}

/**
 * Normalizes all sealed scene clips to uniform dimensions/fps, stitches them
 * (with optional 0.25s xfade transitions and automatic concat fallback),
 * and mixes the ambient audio bed + optional narration to produce `final/cut.mp4`.
 */
export function concatAndMixCut(opts: {
  clipPaths: string[];
  audioBedPath?: string;
  narrationPath?: string;
  outPath: string;
  width: number;
  height: number;
  targetDurationSec?: number;
  xfadeSec?: number;
}): string {
  if (opts.clipPaths.length === 0) {
    throw new Error("Cannot assemble cut: zero clipPaths provided.");
  }
  ensureDir(path.dirname(opts.outPath));
  const ffmpeg = getFfmpegBin();
  const xfadeSec = opts.xfadeSec ?? 0.25;

  const runStitch = (useXfade: boolean) => {
    const inputs: string[] = [];
    for (const clip of opts.clipPaths) {
      inputs.push("-i", clip);
    }

    const filterGraph = buildConcatOrXfadeGraph(
      opts.clipPaths,
      opts.width,
      opts.height,
      useXfade ? xfadeSec : 0,
    );
    const hasBed = Boolean(opts.audioBedPath && fs.existsSync(opts.audioBedPath));
    const hasNarration = Boolean(opts.narrationPath && fs.existsSync(opts.narrationPath));
    const audioCapSec = Math.max(5, Math.ceil((opts.targetDurationSec ?? 22) + 1));

    if (hasBed || hasNarration) {
      let nextIdx = opts.clipPaths.length;
      const audioFilters: string[] = [];
      let audioMap = "";

      if (hasBed && hasNarration) {
        const bedIdx = nextIdx++;
        const narIdx = nextIdx++;
        inputs.push("-stream_loop", "-1", "-t", String(audioCapSec), "-i", opts.audioBedPath!);
        inputs.push("-i", opts.narrationPath!);
        audioFilters.push(`[${bedIdx}:a]afade=t=in:st=0:d=0.6,volume=0.22[bed]`);
        audioFilters.push(`[${narIdx}:a]volume=1.0[nar]`);
        audioFilters.push(`[bed][nar]amix=inputs=2:duration=first:dropout_transition=2[aout]`);
        audioMap = "[aout]";
      } else if (hasBed) {
        const bedIdx = nextIdx++;
        inputs.push("-stream_loop", "-1", "-t", String(audioCapSec), "-i", opts.audioBedPath!);
        audioFilters.push(`[${bedIdx}:a]afade=t=in:st=0:d=0.6,volume=0.55[aout]`);
        audioMap = "[aout]";
      } else {
        const narIdx = nextIdx++;
        inputs.push("-i", opts.narrationPath!);
        audioFilters.push(`[${narIdx}:a]volume=1.0[aout]`);
        audioMap = "[aout]";
      }

      return runBin(ffmpeg, [
        "-y",
        ...inputs,
        "-filter_complex",
        `${filterGraph};${audioFilters.join(";")}`,
        "-map",
        "[vout]",
        "-map",
        audioMap,
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        opts.outPath,
      ]);
    }

    return runBin(ffmpeg, [
      "-y",
      ...inputs,
      "-filter_complex",
      filterGraph,
      "-map",
      "[vout]",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      opts.outPath,
    ]);
  };

  let res = runStitch(xfadeSec > 0);
  if (res.status !== 0 && xfadeSec > 0) {
    res = runStitch(false);
  }
  if (res.status !== 0) {
    throw new Error(`concatAndMixCut failed: ${res.stderr}`);
  }
  return opts.outPath;
}
