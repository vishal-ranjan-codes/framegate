import Link from "next/link";
import type { ReactNode } from "react";
import { Clapperboard, Film, Palette, Settings2, ShieldCheck } from "lucide-react";

interface StudioShellProps {
  mode: "local" | "showcase";
  activeNav?: "workspace" | "brands" | "settings";
  breadcrumb?: Array<{ label: string; href?: string }>;
  children: ReactNode;
}

export function StudioShell({
  mode,
  activeNav,
  breadcrumb,
  children,
}: StudioShellProps) {
  return (
    <div className="min-h-screen bg-[#070a11] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-40 h-14 border-b border-[#232d42] bg-[#0a0f1a]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 group-hover:bg-cyan-500/25 transition">
                <Clapperboard className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <span className="font-bold tracking-tight text-sm text-white block">
                  FrameGate
                </span>
                <span className="text-[10px] uppercase tracking-[0.16em] text-slate-400 block">
                  Video Harness Studio
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/"
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "workspace"
                    ? "bg-slate-800 text-white border border-slate-700"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                Workspace
              </Link>
              <Link
                href="/brands"
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "brands"
                    ? "bg-slate-800 text-white border border-slate-700"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Brand Kits
              </Link>
              <Link
                href="/settings"
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "settings"
                    ? "bg-slate-800 text-white border border-slate-700"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                Providers & Config
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              L1–L5 Guardrails Active
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono uppercase tracking-wider ${
                mode === "showcase"
                  ? "border-cyan-500/35 bg-cyan-500/10 text-cyan-300"
                  : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mode === "showcase" ? "bg-cyan-400" : "bg-emerald-400"
                }`}
              />
              {mode === "showcase" ? "VERCEL SHOWCASE" : "LOCAL STUDIO"}
            </span>
          </div>
        </div>
      </header>

      <nav className="md:hidden border-b border-[#1b2335] bg-[#0a0f1a] px-4 py-2 flex items-center gap-2 overflow-x-auto">
        <Link
          href="/"
          className={`px-3 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "workspace"
              ? "bg-slate-800 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Workspace
        </Link>
        <Link
          href="/brands"
          className={`px-3 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "brands"
              ? "bg-slate-800 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Brand Kits
        </Link>
        <Link
          href="/settings"
          className={`px-3 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "settings"
              ? "bg-slate-800 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Providers & Config
        </Link>
      </nav>

      {breadcrumb && breadcrumb.length > 0 && (
        <div className="border-b border-[#1b2335] bg-[#090d16]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-slate-400 overflow-x-auto">
            {breadcrumb.map((item, i) => (
              <div key={`${item.label}-${i}`} className="flex items-center gap-2 shrink-0">
                {i > 0 && <span className="text-slate-600">/</span>}
                {item.href ? (
                  <Link href={item.href} className="hover:text-cyan-300 transition">
                    {item.label}
                  </Link>
                ) : (
                  <span className="text-slate-200 font-medium">{item.label}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>
    </div>
  );
}
