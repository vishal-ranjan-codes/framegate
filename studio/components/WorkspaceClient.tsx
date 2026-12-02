"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Film,
  LayoutGrid,
  List,
  Palette,
  Play,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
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
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [searchQuery, setSearchQuery] = useState("");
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

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.meta.title.toLowerCase().includes(q) ||
        p.meta.id.toLowerCase().includes(q) ||
        (p.brand?.name ?? p.meta.brandId).toLowerCase().includes(q),
    );
  }, [projects, searchQuery]);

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
      {/* Compact Workspace Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Projects
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Multi-brand production pipelines with L1–L5 guardrails and selective refinement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/brands"
            className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition"
          >
            <Palette className="w-3.5 h-3.5 text-zinc-400" />
            Brand Kits ({brands.length})
          </Link>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Project
          </button>
        </div>
      </section>

      {/* Unified Telemetry Strip */}
      <section className="rounded-xl border border-white/[0.08] bg-[#111113] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Active Projects
          </div>
          <div className="text-xl font-semibold tabular-nums text-zinc-100 mt-1">
            {projects.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Sealed Shots
          </div>
          <div className="text-xl font-semibold tabular-nums text-zinc-100 mt-1">
            {totals.sealedShots}{" "}
            <span className="text-sm font-normal text-zinc-500">
              / {totals.totalShots}
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Verified Spend
          </div>
          <div className="text-xl font-semibold tabular-nums text-zinc-100 mt-1">
            ${totals.totalSpent.toFixed(2)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-zinc-400">
            Credits Saved
          </div>
          <div className="text-xl font-semibold tabular-nums text-emerald-400 mt-1">
            ${totals.totalSaved.toFixed(2)}
          </div>
        </div>
      </section>

      {/* Toolbar: Search + View Toggle */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter projects or brands..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25 transition"
            />
          </div>

          <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#111113] p-0.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#111113] p-12 text-center space-y-2.5">
            <Film className="w-7 h-7 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-medium text-zinc-200">
              {projects.length === 0 ? "No video projects yet" : "No matching projects"}
            </h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              {projects.length === 0 ? (
                <>
                  Create a Brand Kit in{" "}
                  <Link href="/brands" className="text-zinc-300 underline">
                    Brand Kits
                  </Link>{" "}
                  or initialize a project via{" "}
                  <code className="text-zinc-300">pnpm fg project init</code>.
                </>
              ) : (
                "Try clearing your search filter."
              )}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProjects.map((p) => {
              const budgetPct = Math.min(
                100,
                Math.round((p.ledger.spentUsd / p.ledger.maxBudgetUsd) * 100),
              );
              const primaryColor = p.brand?.palette.primary ?? "#a1a1aa";

              return (
                <div
                  key={p.meta.id}
                  className="rounded-xl border border-white/[0.08] bg-[#111113] hover:border-white/[0.18] transition flex flex-col justify-between p-4 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
                          style={{ backgroundColor: primaryColor }}
                        />
                        <span className="text-xs text-zinc-400 truncate">
                          {p.brand?.name ?? p.meta.brandId}
                        </span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-zinc-400">
                          {p.meta.aspectRatio}
                        </span>
                      </div>
                      <StatusBadge status={p.meta.status} />
                    </div>

                    <div>
                      <Link
                        href={`/projects/${p.meta.id}`}
                        className="text-base font-semibold text-zinc-100 hover:text-white transition block truncate"
                      >
                        {p.meta.title}
                      </Link>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {p.meta.id}
                      </span>
                    </div>

                    {/* Segmented Shot Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>Shot Pipeline</span>
                        <span className="font-mono tabular-nums text-zinc-300">
                          {p.cac.sealedCount}/{p.cac.totalShots} sealed
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {p.shots.length > 0 ? (
                          p.shots.map((s) => (
                            <div
                              key={s.id}
                              title={`${s.id}: ${s.status}`}
                              className={`h-1.5 flex-1 rounded-full ${
                                s.status === "sealed"
                                  ? "bg-emerald-400/90"
                                  : s.status === "stalled" || s.status === "error"
                                    ? "bg-rose-400/90"
                                    : s.status === "refining" ||
                                        s.status === "awaiting_approval"
                                      ? "bg-amber-400/90"
                                      : "bg-zinc-800"
                              }`}
                            />
                          ))
                        ) : (
                          <div className="h-1.5 flex-1 rounded-full bg-zinc-800" />
                        )}
                      </div>
                    </div>

                    {/* Budget progress */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-400">Spend / Cap</span>
                        <span className="font-mono tabular-nums text-zinc-200">
                          ${p.ledger.spentUsd.toFixed(2)} / $
                          {p.ledger.maxBudgetUsd.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-zinc-200"
                          style={{ width: `${budgetPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
                        <span>
                          ${p.cac.costPerSealedShotUsd.toFixed(3)} / shot
                        </span>
                        <span className="text-emerald-400/90">
                          Saved ${p.ledger.creditsSavedEstimateUsd.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <Link
                      href={`/projects/${p.meta.id}`}
                      className="text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1 transition"
                    >
                      Open Project
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    {p.hasFinalCut && (
                      <Link
                        href={`/projects/${p.meta.id}/cut`}
                        className="px-2.5 py-1 rounded-md bg-zinc-900 border border-white/[0.1] text-zinc-200 text-xs font-medium flex items-center gap-1 hover:bg-zinc-800 transition"
                      >
                        <Play className="w-3 h-3" />
                        Watch Cut
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-[#111113] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 px-4">Project</th>
                    <th className="py-2.5 px-4">Brand</th>
                    <th className="py-2.5 px-4">Aspect</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Shots</th>
                    <th className="py-2.5 px-4">Spend / Cap</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filteredProjects.map((p) => (
                    <tr
                      key={p.meta.id}
                      className="hover:bg-white/[0.02] transition"
                    >
                      <td className="py-3 px-4">
                        <Link
                          href={`/projects/${p.meta.id}`}
                          className="font-medium text-zinc-100 hover:text-white block"
                        >
                          {p.meta.title}
                        </Link>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {p.meta.id}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 text-zinc-300">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                p.brand?.palette.primary ?? "#a1a1aa",
                            }}
                          />
                          {p.brand?.name ?? p.meta.brandId}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-zinc-400">
                        {p.meta.aspectRatio}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={p.meta.status} />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-300">
                        {p.cac.sealedCount}/{p.cac.totalShots}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-300">
                        ${p.ledger.spentUsd.toFixed(2)} / $
                        {p.ledger.maxBudgetUsd.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {p.hasFinalCut && (
                            <Link
                              href={`/projects/${p.meta.id}/cut`}
                              className="px-2 py-1 rounded bg-zinc-900 border border-white/[0.08] text-zinc-300 hover:text-white text-[11px]"
                            >
                              Cut
                            </Link>
                          )}
                          <Link
                            href={`/projects/${p.meta.id}`}
                            className="text-zinc-300 hover:text-white font-medium"
                          >
                            Open →
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl border border-white/[0.12] bg-[#111113] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-100">
                Initialize New Project
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {brands.length === 0 ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-2">
                <p>Create at least one Brand Kit first before initializing a project.</p>
                <Link
                  href="/brands"
                  className="inline-flex items-center gap-1.5 font-medium text-zinc-100 underline"
                >
                  Go to Brand Kits <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1.5 text-xs block">
                    <span className="text-zinc-300 font-medium">Project Title</span>
                    <input
                      required
                      value={title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="HydroPulse 15s Launch"
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm text-zinc-100 focus:outline-none focus:border-white/30"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs block">
                    <span className="text-zinc-300 font-medium">Project Slug</span>
                    <input
                      required
                      pattern="[a-z0-9-]+"
                      value={idSlug}
                      onChange={(e) => setIdSlug(e.target.value)}
                      placeholder="hydropulse-launch"
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm font-mono text-zinc-200 focus:outline-none focus:border-white/30"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1.5 text-xs block">
                    <span className="text-zinc-300 font-medium">Brand Kit</span>
                    <select
                      value={brandId}
                      onChange={(e) => setBrandId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm text-zinc-100 focus:outline-none focus:border-white/30"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs block">
                    <span className="text-zinc-300 font-medium">Aspect Ratio</span>
                    <select
                      value={aspectRatio}
                      onChange={(e) =>
                        setAspectRatio(e.target.value as "9:16" | "16:9")
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm text-zinc-100 focus:outline-none focus:border-white/30"
                    >
                      <option value="9:16">9:16 Vertical</option>
                      <option value="16:9">16:9 Widescreen</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs block">
                    <span className="text-zinc-300 font-medium">Budget Cap (USD)</span>
                    <input
                      type="number"
                      step="0.10"
                      min="0.10"
                      max="50"
                      value={maxBudgetUsd}
                      onChange={(e) => setMaxBudgetUsd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm font-mono text-zinc-100 focus:outline-none focus:border-white/30"
                    />
                  </label>
                </div>

                <label className="space-y-1.5 text-xs block">
                  <span className="text-zinc-300 font-medium">
                    Creative Brief (Checked live by Ethics & Anti-Bias Gate)
                  </span>
                  <textarea
                    required
                    rows={3}
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    placeholder="15s launch reel featuring matte-black HydroPulse smart bottle in a moody gym..."
                    className="w-full px-3 py-2 rounded-lg bg-[#09090b] border border-white/[0.1] text-sm text-zinc-100 focus:outline-none focus:border-white/30"
                  />
                </label>

                {liveEthics && (
                  <div
                    className={`rounded-lg border p-3 text-xs flex items-start gap-2.5 ${
                      liveEthics.blocked
                        ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    }`}
                  >
                    {liveEthics.blocked ? (
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="font-medium">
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
                  <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {submitError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="px-3.5 py-1.5 rounded-lg border border-white/[0.1] text-xs font-medium text-zinc-300 hover:bg-white/[0.05] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || Boolean(liveEthics?.blocked)}
                    className="px-4 py-1.5 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-45 text-zinc-950 font-medium text-xs cursor-pointer"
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
