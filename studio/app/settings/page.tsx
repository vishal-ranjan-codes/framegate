import { CheckCircle2, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import { StudioShell } from "@/components/StudioShell";
import { getStorageModeLabel, listProviderStatuses } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const mode = getStorageModeLabel();
  const providers = listProviderStatuses();

  return (
    <StudioShell
      mode={mode}
      activeNav="settings"
      breadcrumb={[
        { label: "Workspace", href: "/" },
        { label: "Providers" },
      ]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Providers & Harness Invariants
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Adapters resolved from <code className="text-zinc-300">providers.json</code> and local{" "}
            <code className="text-zinc-300">.env</code> keys (secrets are never exposed to the browser).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">{p.name}</h2>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {p.id} · {p.mode}
                  </span>
                </div>
                {p.configured ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/[0.08] bg-zinc-900 text-[11px] font-medium text-zinc-300">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    {p.envKey ? "Configured" : "$0 Ready"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/[0.08] bg-zinc-900 text-[11px] font-medium text-zinc-400">
                    <XCircle className="w-3 h-3 text-amber-400" />
                    Key Unset
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-2.5">
                  <div className="text-[10px] text-zinc-500 uppercase">
                    Est. Cost / Sec
                  </div>
                  <div className="text-zinc-100 font-medium tabular-nums mt-0.5">
                    ${p.estimatedCostPerSecUsd.toFixed(3)}/s
                  </div>
                </div>
                <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-2.5">
                  <div className="text-[10px] text-zinc-500 uppercase">
                    I2V Anchor
                  </div>
                  <div className="text-zinc-200 font-medium mt-0.5">
                    {p.supportsI2v ? "Supported" : "N/A"}
                  </div>
                </div>
              </div>

              {(p.defaultT2vModel || p.envKey) && (
                <div className="text-[11px] font-mono text-zinc-500 space-y-1 pt-1">
                  {p.defaultT2vModel && (
                    <div>
                      T2V: <span className="text-zinc-300">{p.defaultT2vModel}</span>
                    </div>
                  )}
                  {p.defaultI2vModel && (
                    <div>
                      I2V: <span className="text-zinc-300">{p.defaultI2vModel}</span>
                    </div>
                  )}
                  {p.envKey && (
                    <div className="flex items-center gap-1.5">
                      <KeyRound className="w-3 h-3 text-zinc-500" />
                      Env: <span className="text-zinc-300">{p.envKey}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Harness Invariants */}
        <section className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-3">
          <h2 className="text-sm font-medium text-zinc-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Enforced Harness Guardrails (L1–L5)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 space-y-1">
              <div className="font-medium text-zinc-200">
                L1 Deterministic + L4 Disjoint Checker
              </div>
              <p className="text-zinc-400 leading-relaxed">
                <code className="text-zinc-300">ffprobe-static</code> validates duration, dimensions, and
                black frames before a fresh Checker subagent scores 4 lenses
                (≥80/100 to seal). L4 cannot override a failed L1 check.
              </p>
            </div>
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 space-y-1">
              <div className="font-medium text-zinc-200">
                Selective Refinement & Stagnation Brake
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Failed shots are patched via single-variable prompt diffs +{" "}
                <code className="text-zinc-300">i2v_last_frame</code> anchors. Sealed shots stay untouched,
                tracking <code className="text-zinc-300">creditsSavedEstimateUsd</code>. If{" "}
                <code className="text-zinc-300">v2 ≤ v1</code>, the shot halts as <code className="text-zinc-300">stalled</code>.
              </p>
            </div>
            <div className="rounded-lg bg-[#09090b] border border-white/[0.06] p-3.5 space-y-1">
              <div className="font-medium text-zinc-200">
                L5 Spend Gate & Ethics Pre-Flight
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Every brand, project brief, and shot prompt must pass{" "}
                <code className="text-zinc-300">ethics.ts</code> (7 protected traits + anti-impersonation)
                and explicit human spend approval before any paid API call.
              </p>
            </div>
          </div>
        </section>
      </div>
    </StudioShell>
  );
}
