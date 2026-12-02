import type { Ledger, LedgerEntry, Shot } from "./schemas.js";

export interface BudgetCheckResult {
  ok: boolean;
  remainingUsd: number;
  projectedTotalUsd: number;
  reason?: string;
}

export function checkBudget(
  ledger: Ledger,
  estimatedCostUsd: number,
): BudgetCheckResult {
  const remainingUsd = Math.max(0, Number((ledger.maxBudgetUsd - ledger.spentUsd).toFixed(4)));
  const projectedTotalUsd = Number((ledger.spentUsd + estimatedCostUsd).toFixed(4));

  if (estimatedCostUsd > 0 && projectedTotalUsd > ledger.maxBudgetUsd + 1e-6) {
    return {
      ok: false,
      remainingUsd,
      projectedTotalUsd,
      reason: `Budget cap exceeded: projected $${projectedTotalUsd.toFixed(2)} > maxBudgetUsd $${ledger.maxBudgetUsd.toFixed(2)}.`,
    };
  }

  return { ok: true, remainingUsd, projectedTotalUsd };
}

export interface SpendApprovalResult {
  approved: boolean;
  reason?: string;
}

/**
 * L5 Human Gate: any action spending > $0 requires explicit human confirmation
 * (`--confirm-spend` flag or pre-approved spendId in ledger.approvedSpendIds).
 */
export function requireSpendApproval(
  ledger: Ledger,
  spendId: string,
  estimatedCostUsd: number,
  confirmSpendFlag: boolean,
): SpendApprovalResult {
  if (estimatedCostUsd <= 0) {
    return { approved: true };
  }
  if (confirmSpendFlag || ledger.approvedSpendIds.includes(spendId)) {
    return { approved: true };
  }
  return {
    approved: false,
    reason: `L5 Human Spend Gate: spending ~$${estimatedCostUsd.toFixed(3)} requires explicit human confirmation (--confirm-spend or UI approval for "${spendId}").`,
  };
}

export function applySpendEntry(ledger: Ledger, entry: LedgerEntry): Ledger {
  const spentUsd = Number((ledger.spentUsd + entry.costUsd).toFixed(4));
  return {
    ...ledger,
    spentUsd,
    entries: [...ledger.entries, entry],
  };
}

export function recordCreditSavings(ledger: Ledger, savedUsd: number): Ledger {
  return {
    ...ledger,
    creditsSavedEstimateUsd: Number(
      (ledger.creditsSavedEstimateUsd + Math.max(0, savedUsd)).toFixed(4),
    ),
  };
}

export function calculateVideoCac(ledger: Ledger, shots: Shot[]) {
  const sealedCount = shots.filter((s) => s.status === "sealed").length;
  const costPerSealedShotUsd =
    sealedCount > 0 ? Number((ledger.spentUsd / sealedCount).toFixed(4)) : 0;

  return {
    sealedCount,
    totalShots: shots.length,
    totalSpentUsd: ledger.spentUsd,
    maxBudgetUsd: ledger.maxBudgetUsd,
    creditsSavedEstimateUsd: ledger.creditsSavedEstimateUsd,
    costPerSealedShotUsd,
  };
}
