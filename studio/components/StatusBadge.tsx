import type { ShotStatus } from "@/lib/domain/schemas";

const DOT_COLORS: Record<string, string> = {
  sealed: "bg-emerald-400",
  assembled: "bg-emerald-400",
  active: "bg-zinc-100",
  inspecting: "bg-sky-400",
  refining: "bg-amber-400",
  generating: "bg-indigo-400",
  awaiting_approval: "bg-amber-400",
  awaiting_hitl: "bg-violet-400",
  stalled: "bg-rose-400",
  exhausted: "bg-rose-400",
  error: "bg-rose-400",
  planned: "bg-zinc-500",
};

export function StatusBadge({
  status,
  label,
}: {
  status: ShotStatus | string;
  label?: string;
}) {
  const dotCls = DOT_COLORS[status] ?? DOT_COLORS.planned;
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-white/[0.08] bg-zinc-900/90 text-[11px] font-medium text-zinc-300 capitalize">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} />
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}
