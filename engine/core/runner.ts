import fs from "node:fs";
import path from "node:path";
import { evaluateEthics } from "../../studio/lib/domain/ethics.js";
import { checkBudget, requireSpendApproval } from "../../studio/lib/domain/ledger.js";
import {
  BrandKitSchema,
  ProductionBibleSchema,
  type L1Check,
  type ProviderId,
  type Shot,
} from "../../studio/lib/domain/schemas.js";
import { extractKeyframes, probeVideoL1 } from "../media/ffmpeg.js";
import { copyHitlClip, hitlAdapter, HitlPauseError } from "../providers/hitl.js";
import { hyperframesAdapter } from "../providers/hyperframes.js";
import { kieAdapter } from "../providers/kie.js";
import type { VideoProviderAdapter } from "../providers/types.js";
import { wavespeedAdapter } from "../providers/wavespeed.js";
import { checkShotDependenciesReady } from "./dag.js";
import { appendRunEvent, readLedger, recordProjectSpend } from "./ledger-fs.js";
import { ensureDir, getProjectDir, getRepoRoot, readJson } from "./paths.js";
import { readProjectShots, writeProjectShots } from "./project.js";

const ADAPTERS: Record<ProviderId, VideoProviderAdapter> = {
  wavespeed: wavespeedAdapter,
  kie: kieAdapter,
  hyperframes: hyperframesAdapter,
  hitl: hitlAdapter,
};

export interface GenerateShotOptions {
  providerOverride?: ProviderId;
  dryRun?: boolean;
  confirmSpend?: boolean;
}

export async function generateShot(
  projectId: string,
  shotId: string,
  opts: GenerateShotOptions = {},
  root = getRepoRoot(),
): Promise<{ shot: Shot; videoPath: string; costUsd: number }> {
  const projectDir = getProjectDir(projectId, root);
  const bible = ProductionBibleSchema.parse(readJson<unknown>(path.join(projectDir, "bible.json")));
  const brand = BrandKitSchema.parse(
    readJson<unknown>(path.join(projectDir, "brand-snapshot", "brand.json")),
  );
  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  if (shot.status === "sealed") {
    throw new Error(`Shot "${shotId}" is already sealed (v${shot.sealedVersion}).`);
  }

  const ethics = evaluateEthics(shot.prompt);
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked shot prompt: ${ethics.reasons.join("; ")}`);
  }

  const depStatus = checkShotDependenciesReady(shot, shots);
  if (!depStatus.ready) {
    throw new Error(
      `Shot "${shotId}" blocked by DAG dependencies: waiting on [${depStatus.waitingOn.join(", ")}].`,
    );
  }

  const providerId = opts.providerOverride ?? shot.provider;
  const adapter = ADAPTERS[providerId];
  const estimatedCost = adapter.estimateCostUsd(shot, Boolean(opts.dryRun));

  const ledger = readLedger(projectId, root);
  const spendId = `${shotId}-v${shot.attempts.length + 1}`;
  const approval = requireSpendApproval(
    ledger,
    spendId,
    estimatedCost,
    Boolean(opts.confirmSpend),
  );
  if (!approval.approved) {
    shots[idx] = { ...shot, status: "awaiting_approval" };
    writeProjectShots(projectId, shots, root);
    throw new Error(approval.reason);
  }

  const budgetCheck = checkBudget(ledger, estimatedCost);
  if (!budgetCheck.ok) {
    shots[idx] = { ...shot, status: "exhausted" };
    writeProjectShots(projectId, shots, root);
    throw new Error(budgetCheck.reason);
  }

  const nextVersion = shot.attempts.length + 1;
  const shotDir = path.join(projectDir, "artifacts", "shots", shotId);
  ensureDir(shotDir);
  const outVideoPath = path.join(shotDir, `v${nextVersion}.mp4`);

  shots[idx] = { ...shot, status: "generating" };
  writeProjectShots(projectId, shots, root);

  const anchorAbsPath = depStatus.anchorFramePath
    ? path.isAbsolute(depStatus.anchorFramePath)
      ? depStatus.anchorFramePath
      : path.join(projectDir, depStatus.anchorFramePath)
    : undefined;

  try {
    const result = await adapter.generateClip({
      projectId,
      projectDir,
      shot,
      bible,
      brand,
      version: nextVersion,
      outVideoPath,
      anchorFramePath: anchorAbsPath,
      dryRun: opts.dryRun,
      onJobCreated: (jobId) => {
        appendRunEvent(
          projectId,
          {
            timestamp: new Date().toISOString(),
            projectId,
            shotId,
            actor: "maker",
            action: "provider_job_submitted",
            status: "submitted",
            details: { provider: providerId, jobId, version: nextVersion },
          },
          root,
        );
      },
    });

    const relVideoPath = path.relative(projectDir, result.videoPath).replace(/\\/g, "/");
    const relAnchorPath = anchorAbsPath
      ? path.relative(projectDir, anchorAbsPath).replace(/\\/g, "/")
      : undefined;

    shots[idx] = {
      ...shot,
      provider: providerId,
      status: "inspecting",
      attempts: [
        ...shot.attempts,
        {
          version: nextVersion,
          createdAt: new Date().toISOString(),
          provider: providerId,
          modelId: result.modelId,
          promptUsed: shot.prompt,
          anchorFramePath: relAnchorPath,
          videoPath: relVideoPath,
          costUsd: result.costUsd,
        },
      ],
    };
    writeProjectShots(projectId, shots, root);

    recordProjectSpend(
      projectId,
      {
        id: spendId,
        timestamp: new Date().toISOString(),
        shotId,
        version: nextVersion,
        provider: providerId,
        modelId: result.modelId,
        costUsd: result.costUsd,
        dryRun: Boolean(opts.dryRun),
        note: result.note,
      },
      root,
    );

    appendRunEvent(
      projectId,
      {
        timestamp: new Date().toISOString(),
        projectId,
        shotId,
        actor: "maker",
        action: "generate_clip",
        status: "inspecting",
        costUsd: result.costUsd,
        details: { provider: providerId, version: nextVersion, videoPath: relVideoPath },
      },
      root,
    );

    return { shot: shots[idx], videoPath: result.videoPath, costUsd: result.costUsd };
  } catch (err) {
    if (err instanceof HitlPauseError) {
      shots[idx] = { ...shot, status: "awaiting_hitl" };
      writeProjectShots(projectId, shots, root);
      appendRunEvent(
        projectId,
        {
          timestamp: new Date().toISOString(),
          projectId,
          shotId,
          actor: "maker",
          action: "hitl_pause",
          status: "awaiting_hitl",
          details: { hitlBriefPath: err.hitlBriefPath },
        },
        root,
      );
      throw err;
    }

    shots[idx] = { ...shot, status: "error" };
    writeProjectShots(projectId, shots, root);
    appendRunEvent(
      projectId,
      {
        timestamp: new Date().toISOString(),
        projectId,
        shotId,
        actor: "maker",
        action: "generate_clip_error",
        status: "error",
        details: { error: err instanceof Error ? err.message : String(err) },
      },
      root,
    );
    throw err;
  }
}

export function ingestHitlClip(
  projectId: string,
  shotId: string,
  sourceMp4Path: string,
  root = getRepoRoot(),
): Shot {
  const projectDir = getProjectDir(projectId, root);
  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  const nextVersion = shot.attempts.length + 1;
  const outVideoPath = path.join(projectDir, "artifacts", "shots", shotId, `v${nextVersion}.mp4`);
  copyHitlClip(sourceMp4Path, outVideoPath);

  const relVideoPath = path.relative(projectDir, outVideoPath).replace(/\\/g, "/");
  shots[idx] = {
    ...shot,
    provider: "hitl",
    status: "inspecting",
    attempts: [
      ...shot.attempts,
      {
        version: nextVersion,
        createdAt: new Date().toISOString(),
        provider: "hitl",
        promptUsed: shot.prompt,
        videoPath: relVideoPath,
        costUsd: 0,
      },
    ],
  };
  writeProjectShots(projectId, shots, root);

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      shotId,
      actor: "human",
      action: "hitl_ingest",
      status: "inspecting",
      costUsd: 0,
      details: { version: nextVersion, videoPath: relVideoPath },
    },
    root,
  );

  return shots[idx];
}

/**
 * Runs L1 deterministic FFmpeg/ffprobe verification and extracts keyframes for L4 inspection.
 */
export function inspectShotL1(
  projectId: string,
  shotId: string,
  root = getRepoRoot(),
): {
  l1Check: L1Check;
  frames?: { start: string; mid: string; end: string; last: string };
} {
  const projectDir = getProjectDir(projectId, root);
  const bible = ProductionBibleSchema.parse(readJson<unknown>(path.join(projectDir, "bible.json")));
  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  const latest = shot.attempts.at(-1);
  if (!latest) throw new Error(`Shot "${shotId}" has no attempt to inspect.`);

  const absVideoPath = path.isAbsolute(latest.videoPath)
    ? latest.videoPath
    : path.join(projectDir, latest.videoPath);

  const l1Check = probeVideoL1(absVideoPath, bible.aspectRatio, shot.targetDurationSec);
  latest.l1Check = l1Check;

  let relFrames: { start: string; mid: string; end: string; last: string } | undefined;
  if (l1Check.width > 0 && l1Check.height > 0) {
    const framesDir = path.join(
      projectDir,
      "artifacts",
      "shots",
      shotId,
      `frames-v${latest.version}`,
    );
    const extracted = extractKeyframes(absVideoPath, framesDir);
    relFrames = {
      start: path.relative(projectDir, extracted.start).replace(/\\/g, "/"),
      mid: path.relative(projectDir, extracted.mid).replace(/\\/g, "/"),
      end: path.relative(projectDir, extracted.end).replace(/\\/g, "/"),
      last: path.relative(projectDir, extracted.last).replace(/\\/g, "/"),
    };
    latest.frames = relFrames;
  }

  shots[idx] = { ...shot, status: l1Check.passed ? "inspecting" : "error" };
  writeProjectShots(projectId, shots, root);

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      shotId,
      actor: "checker",
      action: "l1_inspect",
      status: l1Check.passed ? "pass" : "fail",
      details: { version: latest.version, l1Check, frames: relFrames },
    },
    root,
  );

  return { l1Check, frames: relFrames };
}
