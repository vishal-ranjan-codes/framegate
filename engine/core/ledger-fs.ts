import fs from "node:fs";
import path from "node:path";
import {
  applySpendEntry,
  recordCreditSavings,
} from "../../studio/lib/domain/ledger.js";
import {
  LedgerSchema,
  RunEventSchema,
  type Ledger,
  type LedgerEntry,
  type RunEvent,
} from "../../studio/lib/domain/schemas.js";
import { ensureDir, getProjectDir, getRepoRoot, readJson, writeJsonAtomic } from "./paths.js";

export function readLedger(projectId: string, root = getRepoRoot()): Ledger {
  const filePath = path.join(getProjectDir(projectId, root), "ledger.json");
  return LedgerSchema.parse(readJson<unknown>(filePath));
}

export function writeLedger(
  projectId: string,
  ledger: Ledger,
  root = getRepoRoot(),
): void {
  const filePath = path.join(getProjectDir(projectId, root), "ledger.json");
  writeJsonAtomic(filePath, LedgerSchema.parse(ledger));
}

export function approveSpendId(
  projectId: string,
  spendId: string,
  root = getRepoRoot(),
): Ledger {
  const ledger = readLedger(projectId, root);
  if (!ledger.approvedSpendIds.includes(spendId)) {
    const updated: Ledger = {
      ...ledger,
      approvedSpendIds: [...ledger.approvedSpendIds, spendId],
    };
    writeLedger(projectId, updated, root);
    appendRunEvent(
      projectId,
      {
        timestamp: new Date().toISOString(),
        projectId,
        actor: "human",
        action: "approve_spend",
        status: "approved",
        details: { spendId },
      },
      root,
    );
    return updated;
  }
  return ledger;
}

export function recordProjectSpend(
  projectId: string,
  entry: LedgerEntry,
  root = getRepoRoot(),
): Ledger {
  const current = readLedger(projectId, root);
  const updated = applySpendEntry(current, entry);
  writeLedger(projectId, updated, root);
  return updated;
}

export function addCreditSavings(
  projectId: string,
  savedUsd: number,
  root = getRepoRoot(),
): Ledger {
  const current = readLedger(projectId, root);
  const updated = recordCreditSavings(current, savedUsd);
  writeLedger(projectId, updated, root);
  return updated;
}

export function appendRunEvent(
  projectId: string,
  event: RunEvent,
  root = getRepoRoot(),
): void {
  const parsed = RunEventSchema.parse(event);
  const runsPath = path.join(getProjectDir(projectId, root), "runs.jsonl");
  ensureDir(path.dirname(runsPath));
  fs.appendFileSync(runsPath, `${JSON.stringify(parsed)}\n`, "utf8");
}

export function readRunEvents(projectId: string, root = getRepoRoot()): RunEvent[] {
  const runsPath = path.join(getProjectDir(projectId, root), "runs.jsonl");
  if (!fs.existsSync(runsPath)) return [];
  return fs
    .readFileSync(runsPath, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => RunEventSchema.parse(JSON.parse(line)));
}
