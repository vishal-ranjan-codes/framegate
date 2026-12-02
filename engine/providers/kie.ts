import path from "node:path";
import type { Shot } from "../../studio/lib/domain/schemas.js";
import { ensureDir } from "../core/paths.js";
import { renderBrandedCardMp4 } from "../media/ffmpeg.js";
import { downloadFileToLocal, uploadAnchorFrame } from "./media-upload.js";
import type { GenerateClipContext, GenerateClipResult, VideoProviderAdapter } from "./types.js";

const DEFAULT_KIE_MODEL = "kling/v2-1-standard";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const kieAdapter: VideoProviderAdapter = {
  id: "kie",
  supportsI2v: true,

  estimateCostUsd(shot: Shot, dryRun = false): number {
    if (dryRun) return 0;
    return Number((shot.targetDurationSec * 0.065).toFixed(3));
  },

  async generateClip(ctx: GenerateClipContext): Promise<GenerateClipResult> {
    ensureDir(path.dirname(ctx.outVideoPath));
    const modelId = ctx.shot.modelId ?? DEFAULT_KIE_MODEL;

    if (ctx.dryRun) {
      const dims = ctx.bible.aspectRatio === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };
      renderBrandedCardMp4({
        outPath: ctx.outVideoPath,
        width: dims.w,
        height: dims.h,
        durationSec: ctx.shot.targetDurationSec,
        bgHex: ctx.brand.palette.bg,
        primaryHex: ctx.brand.palette.accent,
        textHex: ctx.brand.palette.text,
        headline: `${ctx.shot.title} (Kie Dry-Run)`,
        subline: ctx.shot.prompt.slice(0, 52),
      });
      return {
        videoPath: ctx.outVideoPath,
        costUsd: 0,
        modelId,
        note: "Dry-run local synthesis ($0)",
      };
    }

    const apiKey = process.env.KIE_API_KEY;
    if (!apiKey) {
      throw new Error("KIE_API_KEY is not set in environment or .env.");
    }

    const input: Record<string, unknown> = {
      prompt: ctx.shot.prompt,
      aspect_ratio: ctx.bible.aspectRatio,
      duration: String(Math.min(10, Math.max(5, Math.round(ctx.shot.targetDurationSec)))),
    };

    if (ctx.anchorFramePath) {
      input.image_url = await uploadAnchorFrame("kie", ctx.anchorFramePath, apiKey);
    }

    const createRes = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: modelId, input }),
    });

    if (!createRes.ok) {
      throw new Error(`Kie.ai createTask HTTP ${createRes.status}: ${await createRes.text()}`);
    }

    const createJson = (await createRes.json()) as {
      code?: number;
      msg?: string;
      data?: { taskId?: string };
    };
    // Kie.ai can return HTTP 200 with non-200 inner error code
    if (createJson.code !== 200 || !createJson.data?.taskId) {
      throw new Error(`Kie.ai createTask rejected (code=${createJson.code}): ${createJson.msg ?? ""}`);
    }

    const taskId = createJson.data.taskId;
    ctx.onJobCreated?.(taskId);

    const deadline = Date.now() + 240_000;
    while (Date.now() < deadline) {
      await sleep(4500);
      const pollRes = await fetch(
        `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
        { headers: { Authorization: `Bearer ${apiKey}` } },
      );
      if (!pollRes.ok) continue;

      const pollJson = (await pollRes.json()) as {
        code?: number;
        msg?: string;
        data?: { state?: string; resultJson?: string; failMsg?: string };
      };
      if (pollJson.code !== 200) {
        throw new Error(`Kie.ai recordInfo error (code=${pollJson.code}): ${pollJson.msg ?? ""}`);
      }

      const state = pollJson.data?.state;
      if (state === "success") {
        const resultMeta = JSON.parse(pollJson.data?.resultJson ?? "{}") as {
          resultUrls?: string[];
        };
        const mediaUrl = resultMeta.resultUrls?.[0];
        if (!mediaUrl) {
          throw new Error(`Kie.ai task ${taskId} succeeded without resultUrls.`);
        }
        await downloadFileToLocal(mediaUrl, ctx.outVideoPath);
        return {
          videoPath: ctx.outVideoPath,
          costUsd: this.estimateCostUsd(ctx.shot, false),
          modelId,
          jobId: taskId,
        };
      }
      if (state === "fail") {
        throw new Error(`Kie.ai task ${taskId} failed: ${pollJson.data?.failMsg ?? "unknown"}`);
      }
    }

    throw new Error(`Kie.ai task ${taskId} timed out.`);
  },
};
