import path from "node:path";
import type { Shot } from "../../studio/lib/domain/schemas.js";
import { ensureDir } from "../core/paths.js";
import { renderBrandedCardMp4 } from "../media/ffmpeg.js";
import { downloadFileToLocal, uploadAnchorFrame } from "./media-upload.js";
import type { GenerateClipContext, GenerateClipResult, VideoProviderAdapter } from "./types.js";

export const DEFAULT_KIE_MODEL = "veo-3-1";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface KieTaskRequest {
  model: string;
  input: Record<string, unknown>;
}

/**
 * Builds an exact Kie.ai `/api/v1/jobs/createTask` payload tailored to the selected
 * market model family (`veo-3-1`, `seedance-2-*`, `wan/2-2-a14b-*`, `grok-imagine/*`).
 */
export function buildKieTaskPayload(opts: {
  modelId: string;
  prompt: string;
  aspectRatio: "9:16" | "16:9";
  durationSec: number;
  anchorUrl?: string;
}): KieTaskRequest {
  const { modelId, prompt, aspectRatio, durationSec, anchorUrl } = opts;

  if (modelId === "veo-3-1" || modelId.startsWith("veo3")) {
    const tier = modelId === "veo3_fast" || modelId === "veo3" ? modelId : "veo3_lite";
    const allowedDur = durationSec <= 4 ? 4 : durationSec <= 6 ? 6 : 8;
    return {
      model: "veo-3-1",
      input: {
        prompt,
        model: tier,
        generation_type: anchorUrl ? "FIRST_AND_LAST_FRAMES_2_VIDEO" : "TEXT_2_VIDEO",
        aspect_ratio: aspectRatio,
        duration: allowedDur,
        resolution: "720p",
        ...(anchorUrl ? { image_urls: [anchorUrl] } : {}),
      },
    };
  }

  if (modelId.startsWith("bytedance/seedance-2") || modelId.startsWith("bytedance/seedance-2-5")) {
    return {
      model: modelId,
      input: {
        prompt,
        aspect_ratio: aspectRatio,
        duration: Math.min(10, Math.max(4, Math.round(durationSec))),
        resolution: "720p",
        generate_audio: false,
        ...(anchorUrl ? { first_frame_url: anchorUrl } : {}),
      },
    };
  }

  if (modelId.startsWith("wan/2-2-a14b")) {
    if (anchorUrl) {
      return {
        model: "wan/2-2-a14b-image-to-video-turbo",
        input: { prompt, image_url: anchorUrl, resolution: "720p" },
      };
    }
    return {
      model: "wan/2-2-a14b-text-to-video-turbo",
      input: { prompt, resolution: "720p", aspect_ratio: aspectRatio },
    };
  }

  if (modelId.startsWith("wan/2-6-flash")) {
    return {
      model: anchorUrl ? "wan/2-6-flash-image-to-video" : "wan/2-6-text-to-video",
      input: {
        prompt,
        duration: durationSec >= 8 ? "10" : "5",
        resolution: "720p",
        audio: false,
        ...(anchorUrl ? { image_urls: [anchorUrl] } : {}),
      },
    };
  }

  if (modelId.startsWith("grok-imagine/")) {
    return {
      model: anchorUrl ? "grok-imagine/image-to-video" : "grok-imagine/text-to-video",
      input: {
        prompt,
        aspect_ratio: aspectRatio,
        ...(anchorUrl ? { image_urls: [anchorUrl] } : {}),
      },
    };
  }

  return {
    model: modelId,
    input: {
      prompt,
      aspect_ratio: aspectRatio,
      duration: String(Math.min(10, Math.max(5, Math.round(durationSec)))),
      ...(anchorUrl ? { image_url: anchorUrl, image_urls: [anchorUrl] } : {}),
    },
  };
}

export interface KiePollResult {
  taskId: string;
  mediaUrls: string[];
  rawData: Record<string, unknown>;
}

/**
 * Shared Kie.ai `/api/v1/jobs/createTask` + `/api/v1/jobs/recordInfo` runner
 * used by both Video and Suno/TTS Audio generators.
 */
export async function submitAndPollKieTask(opts: {
  apiKey: string;
  requestBody: KieTaskRequest;
  onJobCreated?: (taskId: string) => void;
  timeoutMs?: number;
}): Promise<KiePollResult> {
  const createRes = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(opts.requestBody),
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
    throw new Error(
      `Kie.ai createTask rejected (code=${createJson.code}): ${createJson.msg ?? JSON.stringify(createJson)}`,
    );
  }

  const taskId = createJson.data.taskId;
  opts.onJobCreated?.(taskId);

  const deadline = Date.now() + (opts.timeoutMs ?? 240_000);
  while (Date.now() < deadline) {
    await sleep(4500);
    let pollRes: Response;
    try {
      pollRes = await fetch(
        `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
        { headers: { Authorization: `Bearer ${opts.apiKey}` } },
      );
    } catch {
      continue;
    }
    if (!pollRes.ok) continue;

    const pollJson = (await pollRes.json()) as {
      code?: number;
      msg?: string;
      data?: Record<string, unknown> & {
        state?: string;
        resultJson?: string;
        failMsg?: string;
        response?: { data?: Array<{ audio_url?: string; stream_audio_url?: string }> };
      };
    };
    if (pollJson.code !== 200) {
      throw new Error(`Kie.ai recordInfo error (code=${pollJson.code}): ${pollJson.msg ?? ""}`);
    }

    const data = pollJson.data;
    const state = data?.state;
    if (state === "success") {
      const urls: string[] = [];
      if (typeof data?.resultJson === "string" && data.resultJson.trim()) {
        const parsed = JSON.parse(data.resultJson) as { resultUrls?: string[] };
        if (Array.isArray(parsed.resultUrls)) {
          urls.push(...parsed.resultUrls);
        }
      }
      const sunoTracks = data?.response?.data;
      if (Array.isArray(sunoTracks)) {
        for (const track of sunoTracks) {
          const audioUrl = track.audio_url ?? track.stream_audio_url;
          if (audioUrl) urls.push(audioUrl);
        }
      }
      if (urls.length === 0) {
        throw new Error(`Kie.ai task ${taskId} succeeded without media URLs.`);
      }
      return { taskId, mediaUrls: urls, rawData: data ?? {} };
    }
    if (state === "fail") {
      throw new Error(`Kie.ai task ${taskId} failed: ${data?.failMsg ?? "unknown"}`);
    }
  }

  throw new Error(`Kie.ai task ${taskId} timed out.`);
}

export const kieAdapter: VideoProviderAdapter = {
  id: "kie",
  supportsI2v: true,

  estimateCostUsd(shot: Shot, dryRun = false): number {
    if (dryRun) return 0;
    const model = shot.modelId ?? DEFAULT_KIE_MODEL;
    if (model === "veo-3-1") return 0.15;
    if (model === "veo3_fast") return 0.3;
    if (model.startsWith("grok-imagine/")) return Number((shot.targetDurationSec * 0.0225).toFixed(3));
    if (model.startsWith("bytedance/seedance-2-mini")) return Number((shot.targetDurationSec * 0.041).toFixed(3));
    return Number((shot.targetDurationSec * 0.08).toFixed(3));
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

    const anchorUrl = ctx.anchorFramePath
      ? await uploadAnchorFrame("kie", ctx.anchorFramePath, apiKey)
      : undefined;

    const requestBody = buildKieTaskPayload({
      modelId,
      prompt: ctx.shot.prompt,
      aspectRatio: ctx.bible.aspectRatio,
      durationSec: ctx.shot.targetDurationSec,
      anchorUrl,
    });

    const result = await submitAndPollKieTask({
      apiKey,
      requestBody,
      onJobCreated: ctx.onJobCreated,
    });

    await downloadFileToLocal(result.mediaUrls[0], ctx.outVideoPath);
    return {
      videoPath: ctx.outVideoPath,
      costUsd: this.estimateCostUsd(ctx.shot, false),
      modelId: requestBody.model,
      jobId: result.taskId,
    };
  },
};
