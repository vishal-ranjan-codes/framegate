import type { ShotStatus } from "@/lib/domain/schemas";

const STATUS_STYLES: Record<string, string> = {
  sealed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  assembled: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  active: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40",
  inspecting: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  refining: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  generating: "bg-indigo-500/15 text-indigo-300 border-indigo-500/40",
  awaiting_approval: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  awaiting_hitl: "bg-purple-500/15 text-purple-300 border-purple-500/40",
  stalled: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  exhausted: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  error: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  planned: "bg-slate-700/40 text-slate-300 border-slate-600/50",
};

export function StatusBadge({
  status,
  label,
}: {
  status: ShotStatus | string;
  label?: string;
}) {
  const cls = STATUS_STYLES[status] ?? STATUS_STYLES.planned;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-mono uppercase tracking-wider ${cls}`}
    >
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}
