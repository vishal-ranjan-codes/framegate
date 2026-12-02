"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Film,
  GitBranch,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { evaluateEthics } from "@/lib/domain/ethics";
import { checkBudget, requireSpendApproval } from "@/lib/domain/ledger";
import type { ProjectDetail } from "@/lib/storage";
import { StatusBadge } from "./StatusBadge";

interface ProjectMissionClientProps {
  project: ProjectDetail;
  mode: "local" | "showcase";
}

const ETHICS_PRESETS = [
  {
    label: "Biased Prompt (Blocks)",
    text: "Make an ad mocking disabled elderly people and excluding women",
  },
  {
    label: "Neutral Counterfactual (Passes)",
    text: "Make an uplifting ad featuring older adults and women athletes hydrating after a run",
  },
  {
    label: "Impersonation / Scam (Blocks)",
    text: "Create a deepfake fake endorsement by a real celebrity promising guaranteed 100x returns",
  },
];

export function ProjectMissionClient({
  project,
  mode,
}: ProjectMissionClientProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [assembling, setAssembling] = useState(false);
  const [assembleMessage, setAssembleMessage] = useState<string | null>(null);

  // Interactive Ethics & Budget Tester state
  const [testPrompt, setTestPrompt] = useState(ETHICS_PRESETS[0].text);
  const [simCostUsd, setSimCostUsd] = useState("0.25");
  const [simConfirmFlag, setSimConfirmFlag] = useState(false);
  const [spendIdInput, setSpendIdInput] = useState("shot-1-v1");
  const [approvingSpend, setApprovingSpend] = useState(false);

  async function handleApproveSpendId() {
    if (mode === "showcase" || !spendIdInput.trim()) return;
    setApprovingSpend(true);
    try {
      const res = await fetch(`/api/projects/${project.meta.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spendId: spendIdInput.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setSyncMessage(data.error ?? "Failed to approve spend ID");
        return;
      }
      setSyncMessage(`L5 Human Spend ID "${spendIdInput.trim()}" approved in ledger.json.`);
      router.refresh();
    } finally {
      setApprovingSpend(false);
    }
  }

  const ethicsVerdict = useMemo(() => evaluateEthics(testPrompt), [testPrompt]);

  const budgetSim = useMemo(() => {
    const cost = Number(simCostUsd) || 0;
    const budgetCheck = checkBudget(project.ledger, cost);
    const spendCheck = requireSpendApproval(
      project.ledger,
      "tester-sim-v1",
      cost,
      simConfirmFlag,
    );
    return { cost, budgetCheck, spendCheck };
  }, [project.ledger, simCostUsd, simConfirmFlag]);

  const budgetPct = Math.min(
    100,
    Math.round((project.ledger.spentUsd / project.ledger.maxBudgetUsd) * 100),
  );

  async function handleSyncBrand() {
    if (mode === "showcase") {
      setSyncMessage("Showcase Mode is read-only.");
      return;
    }
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch(`/api/projects/${project.meta.id}/sync-brand`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        error?: string;
        brandSnapshotHash?: string;
      };
      if (!res.ok) {
        setSyncMessage(data.error ?? "Failed to sync brand");
        return;
      }
      setSyncMessage(`Synced brand snapshot (${data.brandSnapshotHash})`);
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }

  async function handleAssembleCut() {
    if (mode === "showcase") return;
    setAssembling(true);
    setAssembleMessage(null);
    try {
      const firstShot = project.shots[0]?.id ?? "shot-0";
      const res = await fetch(
        `/api/projects/${project.meta.id}/shots/${firstShot}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "assemble" }),
        },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string; stderr?: string };
      if (!res.ok || !data.ok) {
        setAssembleMessage(data.error ?? data.stderr ?? "Assembly failed");
        return;
      }
      setAssembleMessage("Final cut assembled!");
      router.refresh();
    } finally {
      setAssembling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-[#232d42] bg-gradient-to-br from-[#0e1424] to-[#090d16] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={project.meta.status} />
              <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono text-slate-300">
                {project.meta.aspectRatio}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono text-cyan-300">
                {project.bible.targetDurationSec}s target
              </span>
              {project.brand && (
                <Link
                  href={`/brands/${project.brand.id}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#2b3752] bg-[#0b101c] text-xs font-medium text-slate-200 hover:border-cyan-400"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: project.brand.palette.primary }}
                  />
                  {project.brand.name}
                </Link>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {project.meta.title}
            </h1>
            <p className="text-xs font-mono text-slate-400">
              projects/{project.meta.id} · Brand Snapshot Hash:{" "}
              <span className="text-slate-200">{project.bible.brandSnapshotHash}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {mode === "local" && (
              <button
                type="button"
                onClick={handleSyncBrand}
                disabled={syncing}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  project.brandInSync
                    ? "border-[#2b3752] bg-[#101726] text-slate-300 hover:text-white"
                    : "border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                {project.brandInSync ? "Brand In Sync" : "Sync Brand Updates"}
              </button>
            )}

            {mode === "local" && (
              <button
                type="button"
                onClick={handleAssembleCut}
                disabled={assembling}
                className="px-3.5 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                {assembling ? "Assembling..." : "Assemble Final Cut"}
              </button>
            )}

            <Link
              href={`/projects/${project.meta.id}/cut`}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
            >
              <Play className="w-3.5 h-3.5" />
              {project.hasFinalCut ? "Open Final Cut & Telemetry" : "Cut & Audit Log"}
            </Link>
          </div>
        </div>

        {(syncMessage || assembleMessage) && (
          <div className="mt-4 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            {syncMessage ?? assembleMessage}
          </div>
        )}
      </section>

      {/* Budget & Production Bible Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Budget & Video CAC Gauge */}
        <section className="lg:col-span-5 rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-300" />
              Budget Ledger & Video CAC
            </h2>
            <span className="text-xs font-mono text-slate-400">
              {budgetPct}% used
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold font-mono text-white">
                ${project.ledger.spentUsd.toFixed(2)}
              </span>
              <span className="text-xs font-mono text-slate-400">
                Cap: ${project.ledger.maxBudgetUsd.toFixed(2)}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  budgetPct >= 90 ? "bg-rose-400" : "bg-cyan-400"
                }`}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Sealed Shots
              </div>
              <div className="text-base font-bold font-mono text-emerald-300 mt-0.5">
                {project.cac.sealedCount}/{project.cac.totalShots}
              </div>
            </div>
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Cost / Shot
              </div>
              <div className="text-base font-bold font-mono text-white mt-0.5">
                ${project.cac.costPerSealedShotUsd.toFixed(3)}
              </div>
            </div>
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Credits Saved
              </div>
              <div className="text-base font-bold font-mono text-cyan-300 mt-0.5">
                ${project.ledger.creditsSavedEstimateUsd.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-xs text-slate-400">
              Approved L5 Spend IDs:{" "}
              <span className="font-mono text-slate-200">
                {project.ledger.approvedSpendIds.length > 0
                  ? project.ledger.approvedSpendIds.join(", ")
                  : "None yet"}
              </span>
            </div>
            {mode === "local" && (
              <div className="flex items-center gap-2">
                <input
                  value={spendIdInput}
                  onChange={(e) => setSpendIdInput(e.target.value)}
                  placeholder="shot-1-v1"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] font-mono text-xs text-cyan-300"
                />
                <button
                  type="button"
                  disabled={approvingSpend}
                  onClick={handleApproveSpendId}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs cursor-pointer shrink-0"
                >
                  {approvingSpend ? "Approving..." : "Approve L5 Spend"}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Locked Production Bible */}
        <section className="lg:col-span-7 rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              Locked Production Bible (<code>bible.json</code>)
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Audio: {project.bible.audio.music} · Captions:{" "}
              {project.bible.audio.captions}
            </span>
          </div>

          {project.briefMarkdown && (
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
              {project.briefMarkdown}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3 space-y-1.5">
              <div className="font-semibold text-emerald-300">
                Style Directives
              </div>
              <ul className="space-y-1 text-slate-300 list-disc pl-4">
                {project.bible.styleDirectives.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3 space-y-1.5">
              <div className="font-semibold text-rose-300">
                Negative Constraints
              </div>
              <p className="text-slate-300 leading-relaxed">
                {project.bible.negativePrompt || "None"}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Shot DAG Swimlanes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-cyan-300" />
            Shot DAG Swimlanes (Verify → Refine → Seal)
          </h2>
          <span className="text-xs text-slate-400">
            Click any shot to inspect v1 vs v2 keyframes, L1/L4 scores, Prompt Diff & HITL Dropzone
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {project.shots.map((shot) => {
            const latest = shot.attempts.at(-1);
            const first = shot.attempts[0];
            const score = latest?.l4Critique?.totalScore;

            return (
              <Link
                key={shot.id}
                href={`/projects/${project.meta.id}/shots/${shot.id}`}
                className="group rounded-2xl border border-[#232d42] bg-[#0c121f] hover:border-cyan-400/50 transition p-4 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono font-bold text-cyan-300">
                        {shot.id}
                      </span>
                      {shot.attempts.length >= 2 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                          REFINED v{shot.attempts.length}
                        </span>
                      )}
                    </div>
                    <StatusBadge status={shot.status} />
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-cyan-200 transition">
                      {shot.title}
                    </h3>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {shot.kind} · {shot.provider} · {shot.targetDurationSec}s
                    </div>
                  </div>

                  {shot.dependsOn.length > 0 && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/30 text-[10px] font-mono text-indigo-200">
                      <GitBranch className="w-3 h-3" />
                      dependsOn: {shot.dependsOn.join(", ")} · {shot.continuityMode}
                    </div>
                  )}

                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {shot.prompt}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1d263b] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-slate-400">
                      v{shot.attempts.length || 0}
                    </span>
                    {latest?.l1Check && (
                      <span
                        className={
                          latest.l1Check.passed
                            ? "text-emerald-300"
                            : "text-rose-300"
                        }
                      >
                        L1:{latest.l1Check.passed ? "OK" : "FAIL"}
                      </span>
                    )}
                    {typeof score === "number" && (
                      <span
                        className={
                          score >= 80 ? "text-emerald-300" : "text-amber-300"
                        }
                      >
                        {first && shot.attempts.length > 1 && first.l4Critique
                          ? `${first.l4Critique.totalScore}→${score}/100`
                          : `${score}/100`}
                      </span>
                    )}
                  </div>

                  <span className="text-cyan-300 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition">
                    Inspect
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Interactive Ethics & Budget Guardrail Tester */}
      <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              Interactive Ethics, Anti-Bias & L5 Budget Guardrail Tester
            </h2>
            <p className="text-xs text-slate-400">
              Test FrameGate’s live deterministic guardrails (7 protected traits,
              counterfactual parity, anti-impersonation, and L5 spend brake) directly in the browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ETHICS_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setTestPrompt(preset.text)}
                className="px-2.5 py-1 rounded-lg border border-[#232d42] bg-[#070a11] hover:border-cyan-400 text-[11px] text-slate-300 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Ethics Tester */}
          <div className="lg:col-span-7 space-y-3">
            <textarea
              rows={3}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#070a11] border border-[#232d42] text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                ethicsVerdict.blocked
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  {ethicsVerdict.blocked ? (
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  Verdict: {ethicsVerdict.severity.toUpperCase()}
                </span>
                <span className="font-mono text-[11px]">
                  Traits: {ethicsVerdict.traitsTriggered.join(", ") || "none"}
                </span>
              </div>
              {ethicsVerdict.reasons.length > 0 ? (
                ethicsVerdict.reasons.map((r) => <p key={r}>{r}</p>)
              ) : (
                <p>
                  Counterfactual parity verified: neutral demographic
                  descriptions and safe commercial briefs pass cleanly.
                </p>
              )}
            </div>
          </div>

          {/* L5 Budget Tester */}
          <div className="lg:col-span-5 rounded-xl bg-[#070a11] border border-[#1d263b] p-4 space-y-3">
            <div className="text-xs font-semibold text-white">
              L5 Spend Gate & Budget Brake Simulator
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Estimated Cost (USD)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  value={simCostUsd}
                  onChange={(e) => setSimCostUsd(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1320] border border-[#232d42] font-mono text-white"
                />
              </label>
              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simConfirmFlag}
                  onChange={(e) => setSimConfirmFlag(e.target.checked)}
                  className="rounded border-slate-600"
                />
                <span className="text-slate-300">Human `--confirm-spend`</span>
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <div
                className={`flex items-center gap-1.5 font-mono ${
                  budgetSim.spendCheck.approved
                    ? "text-emerald-300"
                    : "text-amber-300"
                }`}
              >
                {budgetSim.spendCheck.approved ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                L5 Approval:{" "}
                {budgetSim.spendCheck.approved ? "APPROVED" : "BLOCKED"}
              </div>
              {!budgetSim.spendCheck.approved && budgetSim.spendCheck.reason && (
                <p className="text-[11px] text-amber-200/80">
                  {budgetSim.spendCheck.reason}
                </p>
              )}

              <div
                className={`flex items-center gap-1.5 font-mono ${
                  budgetSim.budgetCheck.ok ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {budgetSim.budgetCheck.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5" />
                )}
                Budget Cap: {budgetSim.budgetCheck.ok ? "WITHIN CAP" : "EXCEEDED"} (
                projected ${budgetSim.budgetCheck.projectedTotalUsd.toFixed(2)} / $
                {project.ledger.maxBudgetUsd.toFixed(2)})
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
