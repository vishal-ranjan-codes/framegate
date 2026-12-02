"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  FileDiff,
  GitBranch,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ProductionBible, Shot, ShotAttempt } from "@/lib/domain/schemas";
import { StatusBadge } from "./StatusBadge";

export interface ResolvedShotAttempt extends ShotAttempt {
  videoUrl: string;
  anchorFrameUrl?: string;
  frameUrls?: {
    start: string;
    mid: string;
    end: string;
    last: string;
  };
}

interface ShotInspectorClientProps {
  projectId: string;
  projectTitle: string;
  bible: ProductionBible;
  shot: Shot;
  attempts: ResolvedShotAttempt[];
  allShots: Shot[];
  mode: "local" | "showcase";
}

function AttemptCard({
  attempt,
  label,
  aspectRatio,
  isSealed,
}: {
  attempt: ResolvedShotAttempt;
  label: string;
  aspectRatio: "9:16" | "16:9";
  isSealed: boolean;
}) {
  const l1 = attempt.l1Check;
  const l4 = attempt.l4Critique;

  return (
    <div
      className={`rounded-2xl border p-4 space-y-4 ${
        isSealed
          ? "border-emerald-500/45 bg-[#0c1614]"
          : l4 && l4.totalScore < 80
            ? "border-rose-500/35 bg-[#130d14]"
            : "border-[#232d42] bg-[#0c121f]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold font-mono text-white">
            {label} · v{attempt.version}
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
            {attempt.provider}
            {attempt.modelId ? ` · ${attempt.modelId}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-300">
            ${attempt.costUsd.toFixed(3)}
          </span>
          {isSealed && <StatusBadge status="sealed" label="SEALED" />}
          {!isSealed && l4 && l4.totalScore < 80 && (
            <StatusBadge status="error" label="REJECTED" />
          )}
        </div>
      </div>

      {/* Video Player */}
      <div
        className={`w-full rounded-xl overflow-hidden border border-[#1d263b] bg-black mx-auto ${
          aspectRatio === "9:16" ? "max-w-[300px] aspect-[9/16]" : "aspect-video"
        }`}
      >
        <video
          src={attempt.videoUrl}
          controls
          playsInline
          preload="metadata"
          className="w-full h-full object-contain"
        />
      </div>

      {/* Extracted Keyframes */}
      {attempt.frameUrls && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Extracted L1 PNG Keyframes (Checker Evidence)
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(["start", "mid", "end", "last"] as const).map((k) => (
              <div
                key={k}
                className="rounded-lg overflow-hidden border border-[#232d42] bg-black"
              >
                <img
                  src={attempt.frameUrls![k]}
                  alt={`v${attempt.version} ${k} frame`}
                  className="w-full aspect-[9/16] object-cover"
                />
                <div className="text-[10px] font-mono text-center py-0.5 text-slate-400 bg-[#070a11]">
                  {k}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* L1 Deterministic Badge */}
      <div className="rounded-xl border border-[#1d263b] bg-[#070a11] p-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            {l1?.passed ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            )}
            L1 Deterministic FFprobe Check
          </span>
          <span
            className={`font-mono font-bold ${
              l1?.passed ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {l1 ? (l1.passed ? "PASS" : "FAIL") : "PENDING"}
          </span>
        </div>
        {l1 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
            <span>{l1.durationSec.toFixed(2)}s</span>
            <span>
              {l1.width}x{l1.height}
            </span>
            <span>aspectOk: {String(l1.aspectRatioOk)}</span>
            <span>blackFrames: {String(l1.hasBlackFrames)}</span>
          </div>
        )}
        {l1 && l1.errors.length > 0 && (
          <p className="text-[11px] text-rose-300">{l1.errors.join("; ")}</p>
        )}
      </div>

      {/* L4 4-Lens Critique */}
      <div className="rounded-xl border border-[#1d263b] bg-[#070a11] p-3 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
            L4 Disjoint Checker Rubric ({l4?.checkerMode ?? "pending"})
          </span>
          <span
            className={`text-sm font-bold font-mono ${
              l4 && l4.totalScore >= 80 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {l4 ? `${l4.totalScore} / 100` : "Not scored"}
          </span>
        </div>

        {l4 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
              <div className="rounded bg-[#0d1320] px-2 py-1.5">
                <div className="text-slate-400">Brief</div>
                <div className="text-white font-bold">
                  {l4.lenses.briefFidelity}/30
                </div>
              </div>
              <div className="rounded bg-[#0d1320] px-2 py-1.5">
                <div className="text-slate-400">Brand</div>
                <div className="text-white font-bold">
                  {l4.lenses.brandConsistency}/30
                </div>
              </div>
              <div className="rounded bg-[#0d1320] px-2 py-1.5">
                <div className="text-slate-400">Continuity</div>
                <div className="text-white font-bold">
                  {l4.lenses.continuity}/20
                </div>
              </div>
              <div className="rounded bg-[#0d1320] px-2 py-1.5">
                <div className="text-slate-400">SafeZones</div>
                <div className="text-white font-bold">
                  {l4.lenses.artifactsSafeZones}/20
                </div>
              </div>
            </div>

            {l4.defects.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-amber-300">
                  Defects Logged:
                </div>
                <ul className="list-disc pl-4 text-[11px] text-slate-300 space-y-0.5">
                  {l4.defects.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {l4.reasoning && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {l4.reasoning}
              </p>
            )}
          </>
        )}
      </div>

      <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3 text-xs space-y-1">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
          Prompt Used (v{attempt.version})
        </div>
        <p className="text-slate-200 leading-relaxed">{attempt.promptUsed}</p>
      </div>
    </div>
  );
}

export function ShotInspectorClient({
  projectId,
  projectTitle,
  bible,
  shot,
  attempts,
  allShots,
  mode,
}: ShotInspectorClientProps) {
  const router = useRouter();
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSpendModal, setShowSpendModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<
    "wavespeed" | "kie" | "hyperframes" | "hitl"
  >(shot.provider);
  const [hitlUploading, setHitlUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(Math.max(0, attempts.length - 1));

  const v1 = attempts[leftIdx] ?? attempts[0];
  const latest = attempts[rightIdx] ?? attempts.at(-1);
  const hasComparison = attempts.length >= 2 && v1 && latest && leftIdx !== rightIdx;

  const brandLockedPrompt = [
    `[Brand-Locked Prompt — ${projectTitle} / ${shot.id}]`,
    `Aspect Ratio: ${bible.aspectRatio} | Duration: ${shot.targetDurationSec}s`,
    `Prompt: ${shot.prompt}`,
    `Style Directives: ${bible.styleDirectives.join("; ")}`,
    `Negative Prompt: ${bible.negativePrompt}`,
  ].join("\n");

  async function handleCopyPrompt() {
    await navigator.clipboard.writeText(brandLockedPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  }

  async function runAction(
    action: "generate" | "inspect",
    opts?: { dryRun?: boolean; confirmSpend?: boolean },
  ) {
    if (mode === "showcase") return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/shots/${shot.id}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            provider: action === "generate" ? selectedProvider : undefined,
            ...opts,
          }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        stderr?: string;
      };
      if (!res.ok || !data.ok) {
        setActionMsg(data.error ?? data.stderr ?? `${action} failed`);
        return;
      }
      setShowSpendModal(false);
      setActionMsg(`${action} completed cleanly.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleHitlUpload(file: File | undefined) {
    if (!file || mode === "showcase") return;
    setHitlUploading(true);
    setActionMsg(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/projects/${projectId}/shots/${shot.id}/hitl`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        stderr?: string;
      };
      if (!res.ok || !data.ok) {
        setActionMsg(data.error ?? data.stderr ?? "HITL ingest failed");
        return;
      }
      setActionMsg(`Ingested ${file.name} and ran L1 FFprobe inspection!`);
      router.refresh();
    } finally {
      setHitlUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Shot Switcher */}
      <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${projectId}`}
                className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Mission Control
              </Link>
              <span className="text-slate-600">·</span>
              <span className="text-xs font-mono text-cyan-300 font-bold">
                {shot.id}
              </span>
              <StatusBadge status={shot.status} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              {shot.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span>kind: {shot.kind}</span>
              <span>·</span>
              <span>provider: {shot.provider}</span>
              <span>·</span>
              <span>duration: {shot.targetDurationSec}s</span>
              {shot.continuityMode !== "none" && (
                <>
                  <span>·</span>
                  <span className="text-indigo-300 flex items-center gap-1">
                    <GitBranch className="w-3 h-3" />
                    {shot.continuityMode} (from {shot.dependsOn.join(", ")})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="px-3 py-2 rounded-xl border border-[#2b3752] bg-[#090d16] hover:border-cyan-400 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5 text-cyan-300" />
              {copiedPrompt ? "Copied!" : "Copy Brand-Locked Prompt"}
            </button>

            {mode === "local" && shot.status !== "sealed" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("generate", { dryRun: true })}
                  className="px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 cursor-pointer"
                >
                  Generate ($0 Dry-Run)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowSpendModal(true)}
                  className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Generate Paid (L5 Gate)
                </button>
                {attempts.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("inspect")}
                    className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs font-semibold cursor-pointer"
                  >
                    Run L1 Inspect
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Shot Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#1d263b]">
          {allShots.map((s) => (
            <Link
              key={s.id}
              href={`/projects/${projectId}/shots/${s.id}`}
              className={`px-2.5 py-1 rounded-lg border text-xs font-mono transition ${
                s.id === shot.id
                  ? "border-cyan-400 bg-cyan-500/15 text-white"
                  : "border-[#232d42] bg-[#070a11] text-slate-400 hover:text-white"
              }`}
            >
              {s.id} ({s.status})
            </Link>
          ))}
        </div>

        {actionMsg && (
          <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            {actionMsg}
          </div>
        )}
      </section>

      {/* Surgical Prompt Diff & I2V Anchor Frame */}
      {(hasComparison || latest?.anchorFrameUrl) && (
        <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <FileDiff className="w-4 h-4 text-cyan-300" />
              Surgical Prompt Diff & I2V Continuity Anchor
            </h2>
            {hasComparison && v1.l4Critique && latest.l4Critique && (
              <span className="text-xs font-mono text-emerald-300 font-bold">
                Score Uplift: {v1.l4Critique.totalScore}/100 →{" "}
                {latest.l4Critique.totalScore}/100
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              className={`${
                latest?.anchorFrameUrl ? "lg:col-span-9" : "lg:col-span-12"
              } space-y-3`}
            >
              {hasComparison && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1">
                    <div className="font-mono text-[11px] text-rose-300 font-semibold">
                      - v{v1.version} Prompt (Rejected)
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {v1.promptUsed}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
                    <div className="font-mono text-[11px] text-emerald-300 font-semibold">
                      + v{latest.version} Refined Prompt
                    </div>
                    <p className="text-slate-200 leading-relaxed">
                      {latest.promptUsed}
                    </p>
                  </div>
                </div>
              )}

              {latest?.l4Critique?.promptDiff && (
                <div className="rounded-xl border border-cyan-500/30 bg-[#070a11] p-3 text-xs">
                  <span className="font-mono text-cyan-300 font-semibold">
                    Checker / Refinement Diff Note:{" "}
                  </span>
                  <span className="text-slate-200">
                    {latest.l4Critique.promptDiff}
                  </span>
                </div>
              )}
            </div>

            {latest?.anchorFrameUrl && (
              <div className="lg:col-span-3 rounded-xl border border-indigo-500/35 bg-[#070a11] p-3 space-y-2">
                <div className="text-[11px] font-mono text-indigo-300 font-semibold">
                  Upstream I2V Anchor Frame
                </div>
                <img
                  src={latest.anchorFrameUrl}
                  alt="Upstream anchor frame"
                  className="w-full max-h-48 object-contain rounded-lg bg-black"
                />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Side-by-Side Attempts */}
      {attempts.length > 2 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#232d42] bg-[#0c121f] px-4 py-2.5 text-xs">
          <span className="font-mono text-slate-400">Compare Versions:</span>
          <select
            value={leftIdx}
            onChange={(e) => setLeftIdx(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#070a11] border border-[#232d42] font-mono text-slate-200"
          >
            {attempts.map((a, idx) => (
              <option key={a.version} value={idx}>
                Left: v{a.version}
              </option>
            ))}
          </select>
          <select
            value={rightIdx}
            onChange={(e) => setRightIdx(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#070a11] border border-[#232d42] font-mono text-slate-200"
          >
            {attempts.map((a, idx) => (
              <option key={a.version} value={idx}>
                Right: v{a.version}
              </option>
            ))}
          </select>
        </div>
      )}

      {attempts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2b3752] bg-[#0c121f] p-10 text-center space-y-2">
          <Play className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-sm font-semibold text-white">
            No generated attempts yet for {shot.id}
          </h3>
          <p className="text-xs text-slate-400">
            Run <code className="text-cyan-300">pnpm fg generate {projectId} {shot.id}</code>{" "}
            or upload a clip via the HITL Dropzone below.
          </p>
        </div>
      ) : hasComparison ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <AttemptCard
            attempt={v1}
            label="Baseline"
            aspectRatio={bible.aspectRatio}
            isSealed={shot.sealedVersion === v1.version}
          />
          <AttemptCard
            attempt={latest}
            label="Refined"
            aspectRatio={bible.aspectRatio}
            isSealed={shot.sealedVersion === latest.version}
          />
        </div>
      ) : (
        <div className="max-w-xl">
          <AttemptCard
            attempt={attempts[0]}
            label="Attempt"
            aspectRatio={bible.aspectRatio}
            isSealed={shot.sealedVersion === attempts[0].version}
          />
        </div>
      )}

      {/* HITL Dropzone */}
      <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-purple-300" />
              HITL Web Bridge (.mp4 Dropzone)
            </h2>
            <p className="text-xs text-slate-400">
              Generate in Google Flow, Higgsfield, or OpenArt using the copied
              brand-locked prompt, then drop the resulting <code>.mp4</code>{" "}
              here to run L1 FFprobe + Keyframe extraction.
            </p>
          </div>
          <span className="text-[11px] font-mono text-purple-300">
            $0 API Spend
          </span>
        </div>

        <label
          onDragOver={(e) => {
            if (mode === "showcase") return;
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            if (mode === "showcase") return;
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleHitlUpload(dropped);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition ${
            mode === "showcase"
              ? "border-slate-700 bg-[#090d16] opacity-70 cursor-not-allowed"
              : dragActive
                ? "border-purple-400 bg-purple-500/20 cursor-copy"
                : "border-purple-500/40 bg-purple-500/5 hover:bg-purple-500/10 cursor-pointer"
          }`}
        >
          <Sparkles className="w-5 h-5 text-purple-300 mb-2" />
          <span className="text-xs font-medium text-slate-200">
            {hitlUploading
              ? "Ingesting & inspecting .mp4..."
              : mode === "showcase"
                ? "HITL Upload disabled in Vercel Showcase Mode (run locally via `pnpm dev`)"
                : "Click to select or drop an .mp4 clip for HITL ingest"}
          </span>
          <input
            type="file"
            accept="video/mp4"
            disabled={mode === "showcase" || hitlUploading}
            onChange={(e) => handleHitlUpload(e.target.files?.[0])}
            className="hidden"
          />
        </label>
      </section>

      {/* L5 Human Spend Confirmation Modal */}
      {showSpendModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#0d1320] p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <AlertTriangle className="w-5 h-5" />
              L5 Human Spend Gate Confirmation
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Generating <strong>{shot.id}</strong> via{" "}
              <code className="text-cyan-300">{selectedProvider}</code> will submit
              a paid video job against your configured API key and record spend
              in <code>ledger.json</code>.
            </p>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Provider Adapter</span>
              <select
                value={selectedProvider}
                onChange={(e) =>
                  setSelectedProvider(
                    e.target.value as "wavespeed" | "kie" | "hyperframes" | "hitl",
                  )
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] font-mono text-white"
              >
                <option value="wavespeed">wavespeed (WaveSpeedAI)</option>
                <option value="kie">kie (Kie.ai)</option>
                <option value="hyperframes">hyperframes ($0 Local)</option>
                <option value="hitl">hitl (Web Bridge)</option>
              </select>
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSpendModal(false)}
                className="px-3.5 py-2 rounded-lg border border-[#232d42] text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("generate", { confirmSpend: true })}
                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {busy ? "Generating..." : "Confirm Paid Spend & Generate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
