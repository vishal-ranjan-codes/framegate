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

type MissionTab = "shots" | "bible" | "guardrails";

export function ProjectMissionClient({
  project,
  mode,
}: ProjectMissionClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MissionTab>("shots");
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
      {/* Compact Project Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={project.meta.status} />
            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.08] text-[11px] font-mono text-zinc-300">
              {project.meta.aspectRatio}
            </span>
            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.08] text-[11px] font-mono text-zinc-300">
              {project.bible.targetDurationSec}s
            </span>
            {project.brand && (
              <Link
                href={`/brands/${project.brand.id}`}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.08] text-[11px] font-medium text-zinc-300 hover:border-white/20 transition"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: project.brand.palette.primary }}
                />
                {project.brand.name}
              </Link>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
            {project.meta.title}
          </h1>
          <p className="text-xs font-mono text-zinc-500">
            projects/{project.meta.id} · hash {project.bible.brandSnapshotHash}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "local" && (
            <button
              type="button"
              onClick={handleSyncBrand}
              disabled={syncing}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                project.brandInSync
                  ? "border-white/[0.1] bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              {project.brandInSync ? "Brand In Sync" : "Sync Brand"}
            </button>
          )}

          {mode === "local" && (
            <button
              type="button"
              onClick={handleAssembleCut}
              disabled={assembling}
              className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-zinc-400" />
              {assembling ? "Assembling..." : "Assemble Cut"}
            </button>
          )}

          <Link
            href={`/projects/${project.meta.id}/cut`}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs flex items-center gap-1.5 transition"
          >
            <Play className="w-3.5 h-3.5" />
            {project.hasFinalCut ? "Final Cut & Telemetry" : "Cut & Audit Log"}
          </Link>
        </div>
      </section>

      {(syncMessage || assembleMessage) && (
        <div className="rounded-lg border border-white/[0.12] bg-zinc-900 px-3.5 py-2 text-xs text-zinc-200">
          {syncMessage ?? assembleMessage}
        </div>
      )}

      {/* Unified Telemetry Strip */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111113] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        <div className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
            <span>Spend / Cap</span>
            <span className="font-mono tabular-nums">{budgetPct}%</span>
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-zinc-100">
            ${project.ledger.spentUsd.toFixed(2)}{" "}
            <span className="text-xs font-normal text-zinc-500">
              / ${project.ledger.maxBudgetUsd.toFixed(2)}
            </span>
          </div>
          <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                budgetPct >= 90 ? "bg-rose-400" : "bg-zinc-200"
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Sealed Shots
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-zinc-100 mt-1">
            {project.cac.sealedCount}{" "}
            <span className="text-xs font-normal text-zinc-500">
              / {project.cac.totalShots}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Cost / Sealed Shot
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-zinc-100 mt-1">
            ${project.cac.costPerSealedShotUsd.toFixed(3)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Credits Saved
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-emerald-400 mt-1">
            ${project.ledger.creditsSavedEstimateUsd.toFixed(2)}
          </div>
        </div>
      </section>

      {/* Segmented Navigation Tabs */}
      <div className="border-b border-white/[0.08] flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("shots")}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === "shots"
              ? "border-zinc-100 text-zinc-100"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          Shots & DAG ({project.shots.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bible")}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === "bible"
              ? "border-zinc-100 text-zinc-100"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Production Bible
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("guardrails")}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === "guardrails"
              ? "border-zinc-100 text-zinc-100"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Guardrails & Spend
        </button>
      </div>

      {/* Tab 1: Shot DAG Swimlanes */}
      {activeTab === "shots" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-400">
              Select a shot to inspect v1→v2 keyframes, L1/L4 scores, prompt diff, and HITL dropzone.
            </p>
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
                  className="group rounded-xl border border-white/[0.08] bg-[#111113] hover:border-white/[0.2] transition p-4 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-mono font-medium text-zinc-200">
                          {shot.id}
                        </span>
                        {shot.attempts.length >= 2 && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            v{shot.attempts.length}
                          </span>
                        )}
                      </div>
                      <StatusBadge status={shot.status} />
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-zinc-100 group-hover:text-white transition">
                        {shot.title}
                      </h3>
                      <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                        {shot.kind} · {shot.provider} · {shot.targetDurationSec}s
                      </div>
                    </div>

                    {shot.dependsOn.length > 0 && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                        <GitBranch className="w-3 h-3" />
                        {shot.dependsOn.join(", ")} · {shot.continuityMode}
                      </div>
                    )}

                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {shot.prompt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-zinc-500">
                        v{shot.attempts.length || 0}
                      </span>
                      {latest?.l1Check && (
                        <span
                          className={
                            latest.l1Check.passed
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }
                        >
                          L1:{latest.l1Check.passed ? "OK" : "FAIL"}
                        </span>
                      )}
                      {typeof score === "number" && (
                        <span
                          className={
                            score >= 80 ? "text-emerald-400" : "text-amber-400"
                          }
                        >
                          {first && shot.attempts.length > 1 && first.l4Critique
                            ? `${first.l4Critique.totalScore}→${score}`
                            : `${score}/100`}
                        </span>
                      )}
                    </div>

                    <span className="text-zinc-400 group-hover:text-zinc-100 font-medium flex items-center gap-1 transition">
                      Inspect
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 2: Locked Production Bible */}
      {activeTab === "bible" && (
        <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-zinc-400" />
              Locked Production Bible (<code className="text-zinc-300">bible.json</code>)
            </h2>
            <span className="text-[11px] font-mono text-zinc-400">
              Audio: {project.bible.audio.music} · Captions:{" "}
              {project.bible.audio.captions}
            </span>
          </div>

          {project.briefMarkdown && (
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
              {project.briefMarkdown}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 space-y-1.5">
              <div className="font-medium text-emerald-400">
                Style Directives
              </div>
              <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                {project.bible.styleDirectives.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 space-y-1.5">
              <div className="font-medium text-rose-400">
                Negative Constraints
              </div>
              <p className="text-zinc-300 leading-relaxed">
                {project.bible.negativePrompt || "None"}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Guardrails, L5 Approvals & Simulator */}
      {activeTab === "guardrails" && (
        <div className="space-y-4">
          {/* L5 Spend Approvals */}
          <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
                <Coins className="w-4 h-4 text-zinc-400" />
                L5 Human Spend Approvals
              </h2>
              <span className="text-xs font-mono text-zinc-500">
                ledger.json
              </span>
            </div>
            <div className="text-xs text-zinc-400">
              Approved Spend IDs:{" "}
              <span className="font-mono text-zinc-200">
                {project.ledger.approvedSpendIds.length > 0
                  ? project.ledger.approvedSpendIds.join(", ")
                  : "None yet"}
              </span>
            </div>
            {mode === "local" && (
              <div className="flex items-center gap-2 max-w-md">
                <input
                  value={spendIdInput}
                  onChange={(e) => setSpendIdInput(e.target.value)}
                  placeholder="shot-1-v1"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] font-mono text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                />
                <button
                  type="button"
                  disabled={approvingSpend}
                  onClick={handleApproveSpendId}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs cursor-pointer shrink-0"
                >
                  {approvingSpend ? "Approving..." : "Approve L5 Spend"}
                </button>
              </div>
            )}
          </section>

          {/* Interactive Ethics & Budget Guardrail Tester */}
          <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Ethics, Anti-Bias & Budget Simulator
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Live deterministic check across 7 protected traits, counterfactual parity, and L5 spend brake.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ETHICS_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTestPrompt(preset.text)}
                    className="px-2.5 py-1 rounded-md border border-white/[0.08] bg-[#09090b] hover:border-white/20 text-[11px] text-zinc-300 cursor-pointer transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 space-y-3">
                <textarea
                  rows={3}
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-white/30"
                />
                <div
                  className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                    ethicsVerdict.blocked
                      ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  }`}
                >
                  <div className="flex items-center justify-between font-medium">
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

              <div className="lg:col-span-5 rounded-lg bg-[#09090b] border border-white/[0.06] p-4 space-y-3">
                <div className="text-xs font-medium text-zinc-100">
                  L5 Spend Gate Simulator
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Est. Cost (USD)</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={simCostUsd}
                      onChange={(e) => setSimCostUsd(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[#111113] border border-white/[0.1] font-mono text-zinc-100"
                    />
                  </label>
                  <label className="flex items-center gap-2 pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simConfirmFlag}
                      onChange={(e) => setSimConfirmFlag(e.target.checked)}
                      className="rounded border-zinc-600"
                    />
                    <span className="text-zinc-300">--confirm-spend</span>
                  </label>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div
                    className={`flex items-center gap-1.5 font-mono ${
                      budgetSim.spendCheck.approved
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  >
                    {budgetSim.spendCheck.approved ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    L5: {budgetSim.spendCheck.approved ? "APPROVED" : "BLOCKED"}
                  </div>
                  {!budgetSim.spendCheck.approved && budgetSim.spendCheck.reason && (
                    <p className="text-[11px] text-amber-200/80">
                      {budgetSim.spendCheck.reason}
                    </p>
                  )}

                  <div
                    className={`flex items-center gap-1.5 font-mono ${
                      budgetSim.budgetCheck.ok ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {budgetSim.budgetCheck.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    )}
                    Cap: {budgetSim.budgetCheck.ok ? "WITHIN CAP" : "EXCEEDED"} ($
                    {budgetSim.budgetCheck.projectedTotalUsd.toFixed(2)} / $
                    {project.ledger.maxBudgetUsd.toFixed(2)})
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
