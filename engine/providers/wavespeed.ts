import path from "node:path";
import type { Shot } from "../../studio/lib/domain/schemas.js";
import { ensureDir } from "../core/paths.js";
import { renderBrandedCardMp4 } from "../media/ffmpeg.js";
import { downloadFileToLocal, uploadAnchorFrame } from "./media-upload.js";
import type { GenerateClipContext, GenerateClipResult, VideoProviderAdapter } from "./types.js";

const DEFAULT_T2V_MODEL = "alibaba/wan-2.1/t2v-720p";
const DEFAULT_I2V_MODEL = "alibaba/wan-2.1/i2v-720p";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const wavespeedAdapter: VideoProviderAdapter = {
  id: "wavespeed",
  supportsI2v: true,

  estimateCostUsd(shot: Shot, dryRun = false): number {
    if (dryRun) return 0;
    return Number((shot.targetDurationSec * 0.05).toFixed(3));
  },

  async generateClip(ctx: GenerateClipContext): Promise<GenerateClipResult> {
    ensureDir(path.dirname(ctx.outVideoPath));
    const modelId =
      ctx.shot.modelId ??
      (ctx.anchorFramePath ? DEFAULT_I2V_MODEL : DEFAULT_T2V_MODEL);

    if (ctx.dryRun) {
      const dims = ctx.bible.aspectRatio === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };
      renderBrandedCardMp4({
        outPath: ctx.outVideoPath,
        width: dims.w,
        height: dims.h,
        durationSec: ctx.shot.targetDurationSec,
        bgHex: ctx.brand.palette.bg,
        primaryHex: ctx.brand.palette.primary,
        textHex: ctx.brand.palette.text,
        headline: `${ctx.shot.title} (v${ctx.version} Dry-Run)`,
        subline: ctx.shot.prompt.slice(0, 52),
      });
      return {
        videoPath: ctx.outVideoPath,
        costUsd: 0,
        modelId,
        note: "Dry-run local synthesis ($0)",
      };
    }

    const apiKey = process.env.WAVESPEED_API_KEY;
    if (!apiKey) {
      throw new Error("WAVESPEED_API_KEY is not set in environment or .env.");
    }

    const payload: Record<string, unknown> = {
      prompt: ctx.shot.prompt,
      negative_prompt: ctx.bible.negativePrompt || undefined,
      duration: Math.min(10, Math.max(5, Math.round(ctx.shot.targetDurationSec))),
      size: ctx.bible.aspectRatio === "9:16" ? "720*1280" : "1280*720",
    };

    if (ctx.anchorFramePath) {
      payload.image = await uploadAnchorFrame("wavespeed", ctx.anchorFramePath, apiKey);
    }

    // Submit once — never auto-retry timed-out POST submissions to prevent double billing.
    const submitRes = await fetch(`https://api.wavespeed.ai/api/v3/${modelId}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!submitRes.ok) {
      throw new Error(`WaveSpeed submit failed (${submitRes.status}): ${await submitRes.text()}`);
    }

    const submitJson = (await submitRes.json()) as {
      id?: string;
      data?: { id?: string; urls?: { get?: string } };
      result_url?: string;
    };
    const predictionId = submitJson.data?.id ?? submitJson.id;
    const resultUrl =
      submitJson.data?.urls?.get ??
      submitJson.result_url ??
      `https://api.wavespeed.ai/api/v3/predictions/${predictionId}/result`;

    if (!predictionId) {
      throw new Error(`WaveSpeed submit missing prediction id: ${JSON.stringify(submitJson)}`);
    }

    ctx.onJobCreated?.(predictionId);

    const deadline = Date.now() + 240_000;
    while (Date.now() < deadline) {
      await sleep(4000);
      const pollRes = await fetch(resultUrl, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!pollRes.ok) continue;

      const pollJson = (await pollRes.json()) as {
        status?: string;
        outputs?: string[];
        error?: string;
        data?: { status?: string; outputs?: string[]; error?: string };
      };
      const status = pollJson.data?.status ?? pollJson.status;
      const outputs = pollJson.data?.outputs ?? pollJson.outputs ?? [];

      if (status === "completed" && outputs[0]) {
        await downloadFileToLocal(outputs[0], ctx.outVideoPath);
        return {
          videoPath: ctx.outVideoPath,
          costUsd: this.estimateCostUsd(ctx.shot, false),
          modelId,
          jobId: predictionId,
        };
      }
      if (status === "failed" || status === "cancelled") {
        throw new Error(
          `WaveSpeed job ${predictionId} ${status}: ${pollJson.data?.error ?? pollJson.error ?? "unknown"}`,
        );
      }
    }

    throw new Error(`WaveSpeed job ${predictionId} timed out waiting for completion.`);
  },
};
