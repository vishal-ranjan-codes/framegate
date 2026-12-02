import fs from "node:fs";
import path from "node:path";
import { getRepoRoot, getSharedDir } from "../core/paths.js";
import { synthesizeAmbientBed } from "./ffmpeg.js";

export const DEFAULT_AUDIO_BED_REL = "audio/pulse-bed.mp3";

/**
 * Ensures the original locally synthesized ambient music bed exists in `shared/audio/`.
 */
export function ensureSharedMusicBed(root = getRepoRoot()): string {
  const bedPath = path.join(getSharedDir(root), DEFAULT_AUDIO_BED_REL);
  if (!fs.existsSync(bedPath)) {
    synthesizeAmbientBed(bedPath, 24);
  }
  return bedPath;
}
