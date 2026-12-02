import path from "node:path";
import { evaluateEthics } from "../../studio/lib/domain/ethics.js";
import {
  L4CritiqueSchema,
  type L4Critique,
  type Shot,
} from "../../studio/lib/domain/schemas.js";
import { addCreditSavings, appendRunEvent } from "./ledger-fs.js";
import { getProjectDir, getRepoRoot, writeJsonAtomic } from "./paths.js";
import { readProjectShots, writeProjectShots } from "./project.js";

export const SEAL_THRESHOLD_SCORE = 80;
export const MAX_RETRIES_PER_SHOT = 2;

export interface RecordCritiqueInput {
  checkerMode: "subagent" | "manual";
  briefFidelity: number;
  brandConsistency: number;
  continuity: number;
  artifactsSafeZones: number;
  defects: string[];
  promptDiff?: string;
  reasoning?: string;
}

export function recordCritique(
  projectId: string,
  shotId: string,
  input: RecordCritiqueInput,
  root = getRepoRoot(),
): { shot: Shot; critique: L4Critique } {
  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  const latest = shot.attempts.at(-1);
  if (!latest) {
    throw new Error(`Shot "${shotId}" has no generated attempt to critique.`);
  }

  const totalScore =
    input.briefFidelity +
    input.brandConsistency +
    input.continuity +
    input.artifactsSafeZones;

  const critique = L4CritiqueSchema.parse({
    checkerMode: input.checkerMode,
    totalScore,
    lenses: {
      briefFidelity: input.briefFidelity,
      brandConsistency: input.brandConsistency,
      continuity: input.continuity,
      artifactsSafeZones: input.artifactsSafeZones,
    },
    defects: input.defects,
    promptDiff: input.promptDiff,
    reasoning: input.reasoning,
    scoredAt: new Date().toISOString(),
  });

  latest.l4Critique = critique;

  const critiquePath = path.join(
    getProjectDir(projectId, root),
    "artifacts",
    "shots",
    shotId,
    `critique-v${latest.version}.json`,
  );
  writeJsonAtomic(critiquePath, critique);

  shots[idx] = { ...shot };
  writeProjectShots(projectId, shots, root);

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      shotId,
      actor: "checker",
      action: "l4_critique",
      status: totalScore >= SEAL_THRESHOLD_SCORE ? "pass" : "reject",
      details: { version: latest.version, totalScore, defects: critique.defects },
    },
    root,
  );

  return { shot: shots[idx], critique };
}

/**
 * Seals a shot ONLY if deterministic L1 checks passed AND L4 score >= 80.
 * Enforces Anti-Pattern #4: L4 cannot override a failed L1 deterministic check.
 */
export function sealShot(
  projectId: string,
  shotId: string,
  root = getRepoRoot(),
): Shot {
  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  const latest = shot.attempts.at(-1);
  if (!latest) {
    throw new Error(`Cannot seal "${shotId}": no attempt exists.`);
  }
  if (!latest.l1Check?.passed) {
    throw new Error(
      `Cannot seal "${shotId}": L1 deterministic check failed (${latest.l1Check?.errors.join("; ") ?? "not inspected"}).`,
    );
  }
  if (!latest.l4Critique) {
    throw new Error(`Cannot seal "${shotId}": missing disjoint L4 critique.`);
  }
  if (latest.l4Critique.totalScore < SEAL_THRESHOLD_SCORE) {
    throw new Error(
      `Cannot seal "${shotId}": L4 score ${latest.l4Critique.totalScore} < ${SEAL_THRESHOLD_SCORE}. Run fg refine instead.`,
    );
  }

  shots[idx] = {
    ...shot,
    status: "sealed",
    sealedVersion: latest.version,
  };
  writeProjectShots(projectId, shots, root);

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      shotId,
      actor: "checker",
      action: "seal_shot",
      status: "sealed",
      details: { version: latest.version, totalScore: latest.l4Critique.totalScore },
    },
    root,
  );

  return shots[idx];
}

export interface RefineInput {
  nextPrompt: string;
  promptDiff: string;
  defects: string[];
}

/**
 * Transitions a rejected shot into `refining` while enforcing:
 * - Anti-Pattern #1: must supply structured defects + surgical promptDiff
 * - Anti-Pattern #5: Stagnation Brake (vN score <= vN-1 score -> `stalled`) & max retries (`exhausted`)
 */
export function prepareRefinement(
  projectId: string,
  shotId: string,
  input: RefineInput,
  root = getRepoRoot(),
): Shot {
  if (!input.nextPrompt.trim() || !input.promptDiff.trim() || input.defects.length === 0) {
    throw new Error(
      "Refinement blocked (Anti-Pattern #1): must supply non-empty nextPrompt, defects[], and a surgical promptDiff.",
    );
  }
  const ethics = evaluateEthics(input.nextPrompt);
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked refined prompt: ${ethics.reasons.join("; ")}`);
  }

  const shots = readProjectShots(projectId, root);
  const idx = shots.findIndex((s) => s.id === shotId);
  if (idx === -1) throw new Error(`Shot "${shotId}" not found in project "${projectId}".`);

  const shot = shots[idx];
  const latest = shot.attempts.at(-1);
  const prev = shot.attempts.length >= 2 ? shot.attempts.at(-2) : undefined;

  if (!latest?.l4Critique) {
    throw new Error(
      `Cannot refine "${shotId}": latest attempt must be inspected & critiqued first (Maker != Checker).`,
    );
  }

  // Stagnation Brake check across consecutive attempts
  if (
    prev?.l4Critique &&
    latest.l4Critique.totalScore <= prev.l4Critique.totalScore
  ) {
    shots[idx] = { ...shot, status: "stalled" };
    writeProjectShots(projectId, shots, root);
    appendRunEvent(
      projectId,
      {
        timestamp: new Date().toISOString(),
        projectId,
        shotId,
        actor: "checker",
        action: "stagnation_brake",
        status: "stalled",
        details: {
          prevScore: prev.l4Critique.totalScore,
          latestScore: latest.l4Critique.totalScore,
        },
      },
      root,
    );
    return shots[idx];
  }

  // Max retries brake
  if (shot.attempts.length >= MAX_RETRIES_PER_SHOT) {
    shots[idx] = { ...shot, status: "exhausted" };
    writeProjectShots(projectId, shots, root);
    appendRunEvent(
      projectId,
      {
        timestamp: new Date().toISOString(),
        projectId,
        shotId,
        actor: "checker",
        action: "max_retries_brake",
        status: "exhausted",
        details: { attempts: shot.attempts.length, maxRetries: MAX_RETRIES_PER_SHOT },
      },
      root,
    );
    return shots[idx];
  }

  latest.l4Critique.promptDiff = input.promptDiff;
  shots[idx] = {
    ...shot,
    prompt: input.nextPrompt,
    status: "refining",
  };
  writeProjectShots(projectId, shots, root);

  // Track credits saved by NOT regenerating already-sealed paid shots
  const savedUsd = shots
    .filter((s) => s.id !== shotId && s.status === "sealed")
    .reduce((sum, s) => {
      const sealedAttempt = s.attempts.find((a) => a.version === s.sealedVersion);
      return sum + (sealedAttempt?.costUsd ?? 0);
    }, 0);
  if (savedUsd > 0) {
    addCreditSavings(projectId, savedUsd, root);
  }

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      shotId,
      actor: "director",
      action: "prepare_refinement",
      status: "refining",
      details: { promptDiff: input.promptDiff, defects: input.defects },
    },
    root,
  );

  return shots[idx];
}
