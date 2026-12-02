import Link from "next/link";
import type { ReactNode } from "react";
import { Clapperboard, Film, Palette, Settings2 } from "lucide-react";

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
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-40 h-12 border-b border-white/[0.08] bg-[#09090b]/85 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="w-7 h-7 rounded-md bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-100 group-hover:border-white/20 transition">
                <Clapperboard className="w-3.5 h-3.5" />
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-semibold tracking-tight text-sm text-zinc-100">
                  FrameGate
                </span>
                <span className="hidden sm:inline text-[11px] text-zinc-500 font-medium">
                  Studio
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-0.5">
              <Link
                href="/"
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "workspace"
                    ? "bg-white/[0.08] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                <Film className="w-3.5 h-3.5 opacity-75" />
                Workspace
              </Link>
              <Link
                href="/brands"
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "brands"
                    ? "bg-white/[0.08] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                <Palette className="w-3.5 h-3.5 opacity-75" />
                Brand Kits
              </Link>
              <Link
                href="/settings"
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeNav === "settings"
                    ? "bg-white/[0.08] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                <Settings2 className="w-3.5 h-3.5 opacity-75" />
                Providers
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/[0.08] bg-zinc-900/80 text-[11px] font-medium text-zinc-400">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mode === "showcase" ? "bg-sky-400" : "bg-emerald-400"
                }`}
              />
              {mode === "showcase" ? "Showcase" : "Local Studio"}
            </span>
          </div>
        </div>
      </header>

      <nav className="md:hidden border-b border-white/[0.06] bg-[#09090b] px-4 py-1.5 flex items-center gap-1 overflow-x-auto">
        <Link
          href="/"
          className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "workspace"
              ? "bg-white/[0.08] text-zinc-100"
              : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          Workspace
        </Link>
        <Link
          href="/brands"
          className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "brands"
              ? "bg-white/[0.08] text-zinc-100"
              : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          Brand Kits
        </Link>
        <Link
          href="/settings"
          className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 ${
            activeNav === "settings"
              ? "bg-white/[0.08] text-zinc-100"
              : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          Providers
        </Link>
      </nav>

      {breadcrumb && breadcrumb.length > 0 && (
        <div className="border-b border-white/[0.06] bg-[#0c0c0e]">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-zinc-500 overflow-x-auto">
            {breadcrumb.map((item, i) => (
              <div key={`${item.label}-${i}`} className="flex items-center gap-2 shrink-0">
                {i > 0 && <span className="text-zinc-700">/</span>}
                {item.href ? (
                  <Link href={item.href} className="hover:text-zinc-200 transition">
                    {item.label}
                  </Link>
                ) : (
                  <span className="text-zinc-200 font-medium">{item.label}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>
    </div>
  );
}
