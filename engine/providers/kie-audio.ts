import path from "node:path";
import { ensureDir } from "../core/paths.js";
import { synthesizeAmbientBed } from "../media/ffmpeg.js";
import { submitAndPollKieTask } from "./kie.js";
import { downloadFileToLocal } from "./media-upload.js";

export interface GenerateSunoOptions {
  prompt: string;
  style: string;
  title: string;
  outPath: string;
  instrumental?: boolean;
  dryRun?: boolean;
}

export async function generateKieSunoMusic(
  opts: GenerateSunoOptions,
): Promise<{ audioPath: string; costUsd: number; taskId?: string }> {
  ensureDir(path.dirname(opts.outPath));
  if (opts.dryRun) {
    synthesizeAmbientBed(opts.outPath, 20);
    return { audioPath: opts.outPath, costUsd: 0 };
  }

  const apiKey = process.env.KIE_API_KEY;
  if (!apiKey) {
    throw new Error("KIE_API_KEY is not set in environment or .env.");
  }

  const res = await submitAndPollKieTask({
    apiKey,
    requestBody: {
      model: "ai-music-api/generate",
      input: {
        custom_mode: true,
        instrumental: opts.instrumental ?? true,
        model: "V5",
        prompt: opts.prompt,
        style: opts.style,
        title: opts.title,
      },
    },
  });

  await downloadFileToLocal(res.mediaUrls[0], opts.outPath);
  return { audioPath: opts.outPath, costUsd: 0.06, taskId: res.taskId };
}

export interface GenerateTtsOptions {
  text: string;
  voice?: string;
  outPath: string;
  dryRun?: boolean;
}

export async function generateKieTts(
  opts: GenerateTtsOptions,
): Promise<{ audioPath: string; costUsd: number; taskId?: string }> {
  ensureDir(path.dirname(opts.outPath));
  if (opts.dryRun) {
    synthesizeAmbientBed(opts.outPath, 8);
    return { audioPath: opts.outPath, costUsd: 0 };
  }

  const apiKey = process.env.KIE_API_KEY;
  if (!apiKey) {
    throw new Error("KIE_API_KEY is not set in environment or .env.");
  }

  const res = await submitAndPollKieTask({
    apiKey,
    requestBody: {
      model: "elevenlabs/text-to-speech-v4-turbo",
      input: {
        text: opts.text,
        voice: opts.voice ?? "Rachel",
      },
    },
  });

  await downloadFileToLocal(res.mediaUrls[0], opts.outPath);
  const costUsd = Number(((opts.text.length / 1000) * 0.028).toFixed(4));
  return { audioPath: opts.outPath, costUsd, taskId: res.taskId };
}
