import type { Shot } from "../../studio/lib/domain/schemas.js";

export interface DagValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates that shot dependencies exist, contain no cycles, and that
 * `i2v_last_frame` continuity shots declare an upstream dependency.
 */
export function validateShotDag(shots: Shot[]): DagValidationResult {
  const errors: string[] = [];
  const byId = new Map(shots.map((s) => [s.id, s]));

  for (const shot of shots) {
    for (const dep of shot.dependsOn) {
      if (!byId.has(dep)) {
        errors.push(`Shot "${shot.id}" depends on unknown shot "${dep}".`);
      }
      if (dep === shot.id) {
        errors.push(`Shot "${shot.id}" cannot depend on itself.`);
      }
    }
    if (shot.continuityMode === "i2v_last_frame" && shot.dependsOn.length === 0) {
      errors.push(
        `Shot "${shot.id}" uses continuityMode "i2v_last_frame" but declares no upstream dependency in dependsOn.`,
      );
    }
  }

  // Cycle detection via DFS
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const node = byId.get(id);
    if (node) {
      for (const dep of node.dependsOn) {
        if (hasCycle(dep)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  for (const shot of shots) {
    if (hasCycle(shot.id)) {
      errors.push(`Cycle detected involving shot "${shot.id}".`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Checks whether a single shot's upstream dependencies are all `sealed`
 * and have a valid `last_frame.png` when `i2v_last_frame` is required.
 */
export function checkShotDependenciesReady(
  shot: Shot,
  allShots: Shot[],
): { ready: boolean; waitingOn: string[]; anchorFramePath?: string } {
  const byId = new Map(allShots.map((s) => [s.id, s]));
  const waitingOn: string[] = [];
  let anchorFramePath: string | undefined;

  for (const depId of shot.dependsOn) {
    const dep = byId.get(depId);
    if (!dep || dep.status !== "sealed") {
      waitingOn.push(depId);
      continue;
    }
    if (shot.continuityMode === "i2v_last_frame") {
      const sealedAttempt = dep.attempts.find(
        (a) => a.version === (dep.sealedVersion ?? dep.attempts.at(-1)?.version),
      );
      if (sealedAttempt?.frames?.last) {
        anchorFramePath = sealedAttempt.frames.last;
      } else {
        waitingOn.push(`${depId}:last_frame`);
      }
    }
  }

  return {
    ready: waitingOn.length === 0,
    waitingOn,
    anchorFramePath,
  };
}

/**
 * Returns all non-terminal shots ready for parallel execution in the current wave.
 */
export function getReadyShots(shots: Shot[]): Shot[] {
  const runnableStatuses = new Set(["planned", "awaiting_approval", "refining"]);
  return shots
    .filter((shot) => runnableStatuses.has(shot.status))
    .filter((shot) => checkShotDependenciesReady(shot, shots).ready)
    .sort((a, b) => a.order - b.order);
}
