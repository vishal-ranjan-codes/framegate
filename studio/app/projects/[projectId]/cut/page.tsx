import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Download,
  Film,
  Sparkles,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { StudioShell } from "@/components/StudioShell";
import { getProjectDetail, getStorageModeLabel } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function FinalCutPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const mode = getStorageModeLabel();
  const project = getProjectDetail(projectId);

  if (!project) {
    return (
      <StudioShell
        mode={mode}
        breadcrumb={[{ label: "Workspace", href: "/" }, { label: projectId }]}
      >
        <div className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-8 text-center">
          <h1 className="text-xl font-bold text-white">
            Project "{projectId}" not found
          </h1>
        </div>
      </StudioShell>
    );
  }

  return (
    <StudioShell
      mode={mode}
      breadcrumb={[
        { label: "Workspace", href: "/" },
        { label: project.meta.title, href: `/projects/${projectId}` },
        { label: "Final Cut & Telemetry" },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <Link
              href={`/projects/${projectId}`}
              className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Mission Control
            </Link>
            <h1 className="text-2xl font-bold text-white">
              {project.meta.title} — Final Cut & Audit Telemetry
            </h1>
          </div>

          {project.finalCutUrl && (
            <a
              href={project.finalCutUrl}
              download={`${project.meta.id}-cut.mp4`}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 self-start"
            >
              <Download className="w-4 h-4" />
              Download cut.mp4
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Player */}
          <section className="lg:col-span-5 rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-emerald-300" />
                Assembled Final Cut
              </h2>
              <StatusBadge
                status={project.hasFinalCut ? "assembled" : "planned"}
                label={project.hasFinalCut ? "L3 VERIFIED CUT" : "NOT ASSEMBLED"}
              />
            </div>

            {project.finalCutUrl ? (
              <div
                className={`w-full rounded-xl overflow-hidden border border-[#1d263b] bg-black mx-auto ${
                  project.meta.aspectRatio === "9:16"
                    ? "max-w-[320px] aspect-[9/16]"
                    : "aspect-video"
                }`}
              >
                <video
                  src={project.finalCutUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#2b3752] bg-[#070a11] p-10 text-center space-y-2">
                <Film className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-400">
                  No <code>artifacts/final/cut.mp4</code> yet. Seal all shots
                  and run <code className="text-cyan-300">pnpm fg assemble {projectId}</code>.
                </p>
              </div>
            )}
          </section>

          {/* Timeline & Cost Summary */}
          <section className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#232d42] bg-[#0c121f] p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Total Spend
                </div>
                <div className="text-lg font-bold font-mono text-white mt-0.5">
                  ${project.ledger.spentUsd.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-[#232d42] bg-[#0c121f] p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Credits Saved
                </div>
                <div className="text-lg font-bold font-mono text-cyan-300 mt-0.5">
                  ${project.ledger.creditsSavedEstimateUsd.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-[#232d42] bg-[#0c121f] p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Cost / Sealed Shot
                </div>
                <div className="text-lg font-bold font-mono text-emerald-300 mt-0.5">
                  ${project.cac.costPerSealedShotUsd.toFixed(3)}
                </div>
              </div>
              <div className="rounded-xl border border-[#232d42] bg-[#0c121f] p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Audio Mix
                </div>
                <div className="text-sm font-bold font-mono text-slate-200 mt-1">
                  {project.bible.audio.music}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-300" />
                Sealed Shot Timeline Breakdown
              </h2>
              <div className="space-y-2">
                {project.shots
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((s) => {
                    const sealedAttempt =
                      s.attempts.find((a) => a.version === s.sealedVersion) ??
                      s.attempts.at(-1);
                    const totalShotCost = s.attempts.reduce(
                      (sum, a) => sum + a.costUsd,
                      0,
                    );
                    return (
                      <Link
                        key={s.id}
                        href={`/projects/${projectId}/shots/${s.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1d263b] bg-[#070a11] hover:border-cyan-500/40 px-3.5 py-2.5 text-xs transition"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-cyan-300">
                            {s.id}
                          </span>
                          <span className="text-white font-medium">
                            {s.title}
                          </span>
                          <span className="font-mono text-slate-400">
                            {s.kind} · {s.provider}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-slate-400">
                            {s.targetDurationSec}s
                          </span>
                          {sealedAttempt?.l4Critique && (
                            <span className="text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              {sealedAttempt.l4Critique.totalScore}/100
                            </span>
                          )}
                          <span className="text-slate-200">
                            ${totalShotCost.toFixed(3)}
                          </span>
                          <StatusBadge status={s.status} />
                        </div>
                      </Link>
                    );
                  })}
              </div>
            </div>
          </section>
        </div>

        {/* Append-only runs.jsonl Audit Log */}
        <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-300" />
              Append-Only Harness Audit Log (<code>runs.jsonl</code> ·{" "}
              {project.runs.length} events)
            </h2>
            <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              Ledger Entries: {project.ledger.entries.length}
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#1d263b]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070a11] text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Actor</th>
                  <th className="px-3 py-2.5">Shot</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Cost</th>
                  <th className="px-3 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#182032] bg-[#090d16]">
                {project.runs
                  .slice()
                  .reverse()
                  .map((ev, idx) => (
                    <tr key={`${ev.timestamp}-${idx}`} className="hover:bg-[#0e1524]">
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {ev.timestamp.replace("T", " ").slice(0, 19)}
                      </td>
                      <td className="px-3 py-2 font-mono text-cyan-300">
                        {ev.actor}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-200">
                        {ev.shotId ?? "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-white">
                        {ev.action}
                      </td>
                      <td className="px-3 py-2 font-mono text-emerald-300">
                        {ev.status}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-200">
                        {typeof ev.costUsd === "number"
                          ? `$${ev.costUsd.toFixed(3)}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400 max-w-xs truncate">
                        {ev.details ? JSON.stringify(ev.details) : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </StudioShell>
  );
}
