import { CheckCircle2, Cpu, KeyRound, ShieldCheck, XCircle } from "lucide-react";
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
        { label: "Providers & Config" },
      ]}
    >
      <div className="space-y-6">
        <div>
          <div className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            Pluggable Adapter Registry
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">
            Provider Hub & Harness Invariants
          </h1>
          <p className="text-sm text-slate-400">
            Providers are resolved from <code>providers.json</code> and local{" "}
            <code>.env</code> keys (raw secrets are never exposed to the browser).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">{p.name}</h2>
                  <span className="text-xs font-mono text-slate-400">
                    id: {p.id} · mode: {p.mode}
                  </span>
                </div>
                {p.configured ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[11px] font-mono text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {p.envKey ? "KEY CONFIGURED" : "$0 READY"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-500/40 bg-amber-500/10 text-[11px] font-mono text-amber-300">
                    <XCircle className="w-3.5 h-3.5" />
                    ENV KEY UNSET
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase">
                    Est. Cost / Sec
                  </div>
                  <div className="text-white font-bold mt-0.5">
                    ${p.estimatedCostPerSecUsd.toFixed(3)}/s
                  </div>
                </div>
                <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-2.5">
                  <div className="text-[10px] text-slate-400 uppercase">
                    I2V Last-Frame Anchor
                  </div>
                  <div className="text-cyan-300 font-bold mt-0.5">
                    {p.supportsI2v ? "Supported" : "N/A"}
                  </div>
                </div>
              </div>

              {(p.defaultT2vModel || p.envKey) && (
                <div className="text-xs font-mono text-slate-400 space-y-1 pt-1">
                  {p.defaultT2vModel && (
                    <div>
                      T2V: <span className="text-slate-200">{p.defaultT2vModel}</span>
                    </div>
                  )}
                  {p.defaultI2vModel && (
                    <div>
                      I2V: <span className="text-slate-200">{p.defaultI2vModel}</span>
                    </div>
                  )}
                  {p.envKey && (
                    <div className="flex items-center gap-1.5">
                      <KeyRound className="w-3 h-3 text-slate-500" />
                      Env Var: <span className="text-cyan-300">{p.envKey}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Harness Invariants */}
        <section className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            Enforced FrameGate Harness Guardrails (L1–L5)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3.5 space-y-1">
              <div className="font-semibold text-cyan-300">
                L1 Deterministic + L4 Disjoint Checker
              </div>
              <p className="text-slate-400 leading-relaxed">
                <code>ffprobe-static</code> validates duration, dimensions, and
                black frames before a fresh Checker subagent scores 4 lenses
                (≥80/100 to seal). L4 cannot override a failed L1 check.
              </p>
            </div>
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3.5 space-y-1">
              <div className="font-semibold text-emerald-300">
                Selective Refinement & Stagnation Brake
              </div>
              <p className="text-slate-400 leading-relaxed">
                Failed shots are patched via single-variable prompt diffs +{" "}
                <code>i2v_last_frame</code> anchors. Sealed shots stay untouched,
                tracking <code>creditsSavedEstimateUsd</code>. If{" "}
                <code>v2 ≤ v1</code>, the shot halts as <code>stalled</code>.
              </p>
            </div>
            <div className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3.5 space-y-1">
              <div className="font-semibold text-amber-300">
                L5 Spend Gate & Ethics Pre-Flight
              </div>
              <p className="text-slate-400 leading-relaxed">
                Every brand, project brief, and shot prompt must pass{" "}
                <code>ethics.ts</code> (7 protected traits + anti-impersonation)
                and explicit human spend approval before any paid API call.
              </p>
            </div>
          </div>
        </section>
      </div>
    </StudioShell>
  );
}
