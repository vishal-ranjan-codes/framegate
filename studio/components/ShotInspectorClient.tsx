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
    <div className="rounded-xl border border-white/[0.08] bg-[#111113] p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-semibold text-zinc-100">
            {label} · v{attempt.version}
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-zinc-400">
            {attempt.provider}
            {attempt.modelId ? ` · ${attempt.modelId}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono tabular-nums text-zinc-400">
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
        className={`w-full rounded-lg overflow-hidden border border-white/[0.08] bg-black mx-auto ${
          aspectRatio === "9:16" ? "max-w-[280px] aspect-[9/16]" : "aspect-video"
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
          <div className="text-[11px] font-medium text-zinc-400">
            Extracted L1 Keyframes
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(["start", "mid", "end", "last"] as const).map((k) => (
              <div
                key={k}
                className="rounded-md overflow-hidden border border-white/[0.08] bg-black"
              >
                <img
                  src={attempt.frameUrls![k]}
                  alt={`v${attempt.version} ${k} frame`}
                  className="w-full aspect-[9/16] object-cover"
                />
                <div className="text-[10px] font-mono text-center py-0.5 text-zinc-400 bg-[#09090b]">
                  {k}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* L1 Deterministic Badge */}
      <div className="rounded-lg border border-white/[0.06] bg-[#09090b] p-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-zinc-200 flex items-center gap-1.5">
            {l1?.passed ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            )}
            L1 FFprobe Check
          </span>
          <span
            className={`font-mono font-semibold ${
              l1?.passed ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {l1 ? (l1.passed ? "PASS" : "FAIL") : "PENDING"}
          </span>
        </div>
        {l1 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-zinc-400">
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
      <div className="rounded-lg border border-white/[0.06] bg-[#09090b] p-3 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-zinc-200 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            L4 Checker Rubric ({l4?.checkerMode ?? "pending"})
          </span>
          <span
            className={`text-sm font-semibold font-mono tabular-nums ${
              l4 && l4.totalScore >= 80 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {l4 ? `${l4.totalScore} / 100` : "Not scored"}
          </span>
        </div>

        {l4 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
              <div className="rounded bg-[#111113] border border-white/[0.05] px-2.5 py-1.5">
                <div className="text-zinc-500">Brief</div>
                <div className="text-zinc-100 font-semibold">
                  {l4.lenses.briefFidelity}/30
                </div>
              </div>
              <div className="rounded bg-[#111113] border border-white/[0.05] px-2.5 py-1.5">
                <div className="text-zinc-500">Brand</div>
                <div className="text-zinc-100 font-semibold">
                  {l4.lenses.brandConsistency}/30
                </div>
              </div>
              <div className="rounded bg-[#111113] border border-white/[0.05] px-2.5 py-1.5">
                <div className="text-zinc-500">Continuity</div>
                <div className="text-zinc-100 font-semibold">
                  {l4.lenses.continuity}/20
                </div>
              </div>
              <div className="rounded bg-[#111113] border border-white/[0.05] px-2.5 py-1.5">
                <div className="text-zinc-500">SafeZones</div>
                <div className="text-zinc-100 font-semibold">
                  {l4.lenses.artifactsSafeZones}/20
                </div>
              </div>
            </div>

            {l4.defects.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-amber-400">
                  Defects Logged
                </div>
                <ul className="list-disc pl-4 text-[11px] text-zinc-300 space-y-0.5">
                  {l4.defects.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {l4.reasoning && (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {l4.reasoning}
              </p>
            )}
          </>
        )}
      </div>

      <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3 text-xs space-y-1">
        <div className="text-[11px] font-mono text-zinc-500">
          Prompt Used (v{attempt.version})
        </div>
        <p className="text-zinc-300 leading-relaxed">{attempt.promptUsed}</p>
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
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${projectId}`}
                className="text-xs text-zinc-400 hover:text-zinc-100 flex items-center gap-1 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Project
              </Link>
              <span className="text-zinc-700">/</span>
              <span className="text-xs font-mono text-zinc-200 font-medium">
                {shot.id}
              </span>
              <StatusBadge status={shot.status} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
              {shot.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500">
              <span>{shot.kind}</span>
              <span>·</span>
              <span>{shot.provider}</span>
              <span>·</span>
              <span>{shot.targetDurationSec}s</span>
              {shot.continuityMode !== "none" && (
                <>
                  <span>·</span>
                  <span className="text-zinc-300 flex items-center gap-1">
                    <GitBranch className="w-3 h-3" />
                    {shot.continuityMode} ({shot.dependsOn.join(", ")})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer transition"
            >
              <ClipboardCopy className="w-3.5 h-3.5 text-zinc-400" />
              {copiedPrompt ? "Copied!" : "Copy Prompt"}
            </button>

            {mode === "local" && shot.status !== "sealed" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("generate", { dryRun: true })}
                  className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer transition"
                >
                  Generate ($0 Dry-Run)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowSpendModal(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium cursor-pointer transition"
                >
                  Generate Paid (L5)
                </button>
                {attempts.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("inspect")}
                    className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium cursor-pointer transition"
                  >
                    Run L1 Inspect
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Shot Switcher Strip */}
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/[0.08]">
          {allShots.map((s) => (
            <Link
              key={s.id}
              href={`/projects/${projectId}/shots/${s.id}`}
              className={`px-2.5 py-1 rounded-md border text-xs font-mono transition ${
                s.id === shot.id
                  ? "border-white/25 bg-zinc-100 text-zinc-950 font-medium"
                  : "border-white/[0.08] bg-[#111113] text-zinc-400 hover:text-zinc-100 hover:border-white/15"
              }`}
            >
              {s.id} · {s.status}
            </Link>
          ))}
        </div>

        {actionMsg && (
          <div className="rounded-lg border border-white/[0.12] bg-zinc-900 px-3.5 py-2 text-xs text-zinc-200">
            {actionMsg}
          </div>
        )}
      </section>

      {/* Surgical Prompt Diff & I2V Anchor Frame */}
      {(hasComparison || latest?.anchorFrameUrl) && (
        <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
              <FileDiff className="w-4 h-4 text-zinc-400" />
              Surgical Prompt Diff & I2V Anchor
            </h2>
            {hasComparison && v1.l4Critique && latest.l4Critique && (
              <span className="text-xs font-mono tabular-nums text-emerald-400 font-medium">
                {v1.l4Critique.totalScore}/100 → {latest.l4Critique.totalScore}/100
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
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3 space-y-1">
                    <div className="font-mono text-[11px] text-rose-400 font-medium">
                      - v{v1.version} Prompt
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      {v1.promptUsed}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-1">
                    <div className="font-mono text-[11px] text-emerald-400 font-medium">
                      + v{latest.version} Refined Prompt
                    </div>
                    <p className="text-zinc-200 leading-relaxed">
                      {latest.promptUsed}
                    </p>
                  </div>
                </div>
              )}

              {latest?.l4Critique?.promptDiff && (
                <div className="rounded-lg border border-white/[0.06] bg-[#09090b] p-3 text-xs">
                  <span className="font-mono text-zinc-400 font-medium">
                    Diff Note:{" "}
                  </span>
                  <span className="text-zinc-200">
                    {latest.l4Critique.promptDiff}
                  </span>
                </div>
              )}
            </div>

            {latest?.anchorFrameUrl && (
              <div className="lg:col-span-3 rounded-lg border border-white/[0.08] bg-[#09090b] p-3 space-y-2">
                <div className="text-[11px] font-mono text-zinc-400">
                  Upstream I2V Anchor
                </div>
                <img
                  src={latest.anchorFrameUrl}
                  alt="Upstream anchor frame"
                  className="w-full max-h-48 object-contain rounded bg-black"
                />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Side-by-Side Attempts */}
      {attempts.length > 2 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.08] bg-[#111113] px-4 py-2 text-xs">
          <span className="font-mono text-zinc-400">Compare:</span>
          <select
            value={leftIdx}
            onChange={(e) => setLeftIdx(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#09090b] border border-white/[0.1] font-mono text-zinc-200"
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
            className="px-2 py-1 rounded bg-[#09090b] border border-white/[0.1] font-mono text-zinc-200"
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
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#111113] p-10 text-center space-y-2">
          <Play className="w-7 h-7 text-zinc-600 mx-auto" />
          <h3 className="text-sm font-medium text-zinc-200">
            No attempts yet for {shot.id}
          </h3>
          <p className="text-xs text-zinc-500">
            Run <code className="text-zinc-300">pnpm fg generate {projectId} {shot.id}</code>{" "}
            or drop an <code className="text-zinc-300">.mp4</code> below.
          </p>
        </div>
      ) : hasComparison ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
      <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
              <Upload className="w-4 h-4 text-zinc-400" />
              HITL Web Bridge (.mp4 Dropzone)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Drop an externally generated <code className="text-zinc-300">.mp4</code> here to run L1 FFprobe + keyframe extraction.
            </p>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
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
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center transition ${
            mode === "showcase"
              ? "border-white/[0.08] bg-[#09090b] opacity-60 cursor-not-allowed"
              : dragActive
                ? "border-white/40 bg-white/[0.06] cursor-copy"
                : "border-white/[0.12] bg-[#09090b] hover:border-white/25 cursor-pointer"
          }`}
        >
          <Sparkles className="w-4 h-4 text-zinc-400 mb-2" />
          <span className="text-xs font-medium text-zinc-300">
            {hitlUploading
              ? "Ingesting & inspecting .mp4..."
              : mode === "showcase"
                ? "HITL Upload disabled in Showcase Mode (run locally via `pnpm dev`)"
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
          <div className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#111113] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4" />
              L5 Human Spend Gate Confirmation
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Generating <strong>{shot.id}</strong> via{" "}
              <code className="text-zinc-100">{selectedProvider}</code> will submit
              a paid video job against your configured API key and record spend
              in <code className="text-zinc-100">ledger.json</code>.
            </p>
            <label className="block space-y-1.5 text-xs">
              <span className="text-zinc-400">Provider Adapter</span>
              <select
                value={selectedProvider}
                onChange={(e) =>
                  setSelectedProvider(
                    e.target.value as "wavespeed" | "kie" | "hyperframes" | "hitl",
                  )
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#09090b] border border-white/[0.1] font-mono text-zinc-100"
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
                className="px-3.5 py-1.5 rounded-lg border border-white/[0.1] text-xs text-zinc-300 hover:bg-white/[0.05] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("generate", { confirmSpend: true })}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs cursor-pointer"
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
