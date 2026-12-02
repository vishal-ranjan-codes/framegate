"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Film,
  Layers,
  Palette,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { evaluateProjectEthics } from "@/lib/domain/ethics";
import type { BrandKit } from "@/lib/domain/schemas";
import type { ProjectSummary } from "@/lib/storage";
import { StatusBadge } from "./StatusBadge";

interface WorkspaceClientProps {
  projects: ProjectSummary[];
  brands: BrandKit[];
  mode: "local" | "showcase";
}

export function WorkspaceClient({
  projects,
  brands,
  mode,
}: WorkspaceClientProps) {
  const router = useRouter();
  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState("");
  const [idSlug, setIdSlug] = useState("");
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [maxBudgetUsd, setMaxBudgetUsd] = useState("1.50");
  const [brief, setBrief] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedBrand = brands.find((b) => b.id === brandId);

  const liveEthics = useMemo(() => {
    if (!brief.trim()) return null;
    return evaluateProjectEthics(brief, [
      title,
      ...(selectedBrand?.visualRules ?? []),
      ...(selectedBrand?.negativeRules ?? []),
    ]);
  }, [brief, title, selectedBrand]);

  const totals = useMemo(() => {
    const totalSpent = projects.reduce((s, p) => s + p.ledger.spentUsd, 0);
    const totalSaved = projects.reduce(
      (s, p) => s + p.ledger.creditsSavedEstimateUsd,
      0,
    );
    const sealedShots = projects.reduce((s, p) => s + p.cac.sealedCount, 0);
    const totalShots = projects.reduce((s, p) => s + p.cac.totalShots, 0);
    return { totalSpent, totalSaved, sealedShots, totalShots };
  }, [projects]);

  function handleTitleChange(val: string) {
    setTitle(val);
    const slug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    setIdSlug(slug);
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (liveEthics?.blocked) {
      setSubmitError(liveEthics.reasons.join(" "));
      return;
    }
    if (mode === "showcase") {
      setSubmitError(
        "Vercel Showcase Mode is read-only. Run `pnpm dev` locally to create new projects.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: idSlug,
          title,
          brandId,
          brief,
          aspectRatio,
          maxBudgetUsd: Number(maxBudgetUsd) || 1.5,
        }),
      });
      const data = (await res.json()) as { error?: string; project?: { id: string } };
      if (!res.ok) {
        setSubmitError(data.error ?? "Failed to create project");
        return;
      }
      setShowNewModal(false);
      router.push(`/projects/${data.project?.id ?? idSlug}`);
      router.refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Hero / Telemetry Strip */}
      <section className="rounded-2xl border border-[#232d42] bg-gradient-to-br from-[#0e1424] via-[#0b101b] to-[#080b12] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              Multi-Brand AI Video Production Harness
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Workspace Mission Control
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every project enforces a locked Production Bible, CSS-token Brand Kit,
              L1 deterministic <code className="text-cyan-300">ffprobe</code> checks,
              disjoint Maker ≠ Checker scoring, and hard L5 spend brakes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/brands"
              className="px-4 py-2.5 rounded-xl border border-[#2b3752] bg-[#12192b] hover:bg-[#19233a] text-sm font-medium text-slate-100 flex items-center gap-2 transition"
            >
              <Palette className="w-4 h-4 text-cyan-300" />
              Brand Kits ({brands.length})
            </Link>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-[#1d263b]">
          <div className="rounded-xl bg-[#090d16] border border-[#1d263b] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Active Projects
            </div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              {projects.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#090d16] border border-[#1d263b] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Sealed Shots
            </div>
            <div className="text-xl font-bold font-mono text-emerald-300 mt-1">
              {totals.sealedShots} / {totals.totalShots}
            </div>
          </div>
          <div className="rounded-xl bg-[#090d16] border border-[#1d263b] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Total Verified Spend
            </div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              ${totals.totalSpent.toFixed(2)}
            </div>
          </div>
          <div className="rounded-xl bg-[#090d16] border border-[#1d263b] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Credits Saved (Selective Loop)
            </div>
            <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
              ${totals.totalSaved.toFixed(2)}
            </div>
          </div>
        </div>
      </section>

      {/* Projects Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-300" />
            Projects
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            Click a project to inspect Shot DAG, v1→v2 diff & Final Cut
          </span>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2b3752] bg-[#0c111d] p-10 text-center space-y-3">
            <Film className="w-8 h-8 text-slate-500 mx-auto" />
            <h3 className="text-base font-semibold text-white">
              No video projects yet
            </h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Create your first Brand Kit in{" "}
              <Link href="/brands" className="text-cyan-300 underline">
                Brand Kits
              </Link>{" "}
              or initialize a project via{" "}
              <code className="text-cyan-300">pnpm fg project init</code>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {projects.map((p) => {
              const budgetPct = Math.min(
                100,
                Math.round((p.ledger.spentUsd / p.ledger.maxBudgetUsd) * 100),
              );
              const primaryColor = p.brand?.palette.primary ?? "#00E5FF";

              return (
                <div
                  key={p.meta.id}
                  className="rounded-2xl border border-[#232d42] bg-[#0d1320] hover:border-cyan-500/40 transition flex flex-col justify-between p-5 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: primaryColor }}
                        />
                        <span className="text-xs font-mono text-slate-300">
                          {p.brand?.name ?? p.meta.brandId}
                        </span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {p.meta.aspectRatio}
                        </span>
                      </div>
                      <StatusBadge status={p.meta.status} />
                    </div>

                    <div>
                      <Link
                        href={`/projects/${p.meta.id}`}
                        className="text-lg font-bold text-white hover:text-cyan-300 transition block"
                      >
                        {p.meta.title}
                      </Link>
                      <span className="text-xs font-mono text-slate-400">
                        projects/{p.meta.id}
                      </span>
                    </div>

                    {/* Shot status mini pills */}
                    <div className="flex flex-wrap gap-1.5">
                      {p.shots.map((s) => (
                        <span
                          key={s.id}
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                            s.status === "sealed"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : s.status === "stalled" || s.status === "error"
                                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                                : "border-slate-700 bg-slate-800/60 text-slate-300"
                          }`}
                        >
                          {s.id} · {s.status}
                        </span>
                      ))}
                    </div>

                    {/* Budget progress */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-amber-300" />
                          Spend / Cap
                        </span>
                        <span className="font-mono text-slate-200">
                          ${p.ledger.spentUsd.toFixed(2)} / $
                          {p.ledger.maxBudgetUsd.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cyan-400"
                          style={{ width: `${budgetPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                        <span>
                          Cost / Sealed Shot: $
                          {p.cac.costPerSealedShotUsd.toFixed(3)}
                        </span>
                        <span className="text-emerald-300">
                          Saved: ${p.ledger.creditsSavedEstimateUsd.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1d263b] flex items-center justify-between gap-2">
                    <Link
                      href={`/projects/${p.meta.id}`}
                      className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                    >
                      Mission Control
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    {p.hasFinalCut ? (
                      <Link
                        href={`/projects/${p.meta.id}/cut`}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-medium flex items-center gap-1 hover:bg-emerald-500/25 transition"
                      >
                        <Play className="w-3 h-3" />
                        Watch Cut
                      </Link>
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500">
                        {p.cac.sealedCount}/{p.cac.totalShots} sealed
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#2a3650] bg-[#0c121f] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Initialize New FrameGate Project
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {brands.length === 0 ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200 space-y-2">
                <p>Create at least one Brand Kit first before initializing a project.</p>
                <Link
                  href="/brands"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 underline"
                >
                  Go to Brand Kits <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Project Title</span>
                    <input
                      required
                      value={title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="HydroPulse 15s Launch"
                      className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm text-white focus:outline-none focus:border-cyan-400"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Project Slug</span>
                    <input
                      required
                      pattern="[a-z0-9-]+"
                      value={idSlug}
                      onChange={(e) => setIdSlug(e.target.value)}
                      placeholder="hydropulse-launch"
                      className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Brand Kit</span>
                    <select
                      value={brandId}
                      onChange={(e) => setBrandId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm text-white focus:outline-none focus:border-cyan-400"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Aspect Ratio</span>
                    <select
                      value={aspectRatio}
                      onChange={(e) =>
                        setAspectRatio(e.target.value as "9:16" | "16:9")
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm text-white focus:outline-none focus:border-cyan-400"
                    >
                      <option value="9:16">9:16 Vertical</option>
                      <option value="16:9">16:9 Widescreen</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Budget Cap (USD)</span>
                    <input
                      type="number"
                      step="0.10"
                      min="0.10"
                      max="50"
                      value={maxBudgetUsd}
                      onChange={(e) => setMaxBudgetUsd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                    />
                  </label>
                </div>

                <label className="space-y-1 text-xs block">
                  <span className="text-slate-300 font-medium">
                    Creative Brief (Checked live by Ethics & Anti-Bias Gate)
                  </span>
                  <textarea
                    required
                    rows={3}
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    placeholder="15s launch reel featuring matte-black HydroPulse smart bottle in a moody gym with glowing cyan LED ring..."
                    className="w-full px-3 py-2 rounded-lg bg-[#070a11] border border-[#232d42] text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </label>

                {liveEthics && (
                  <div
                    className={`rounded-xl border p-3 text-xs flex items-start gap-2.5 ${
                      liveEthics.blocked
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                        : "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    }`}
                  >
                    {liveEthics.blocked ? (
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="font-semibold">
                        {liveEthics.blocked
                          ? "Ethics Guardrail BLOCKED"
                          : "Ethics & Anti-Bias Pre-flight PASSED"}
                      </div>
                      {liveEthics.reasons.map((r) => (
                        <p key={r}>{r}</p>
                      ))}
                      {!liveEthics.blocked && (
                        <p className="text-emerald-300/80 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Safe for production bible compilation
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {submitError && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {submitError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="px-4 py-2 rounded-lg border border-[#232d42] text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || Boolean(liveEthics?.blocked)}
                    className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-45 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    {submitting ? "Initializing..." : "Create Project"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
