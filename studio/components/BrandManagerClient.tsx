"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Check,
  Code2,
  Eye,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { compileTokensCss } from "@/lib/domain/brand-tokens";
import type { BrandKit } from "@/lib/domain/schemas";
import type { SharedTemplateItem } from "@/lib/storage";

interface BrandManagerClientProps {
  initialBrands: BrandKit[];
  initialBrandId?: string;
  templates: SharedTemplateItem[];
  mode: "local" | "showcase";
}

const FALLBACK_SANDBOX_BRANDS: BrandKit[] = [
  {
    id: "hydropulse",
    name: "HydroPulse",
    tagline: "HYDRATE SMARTER",
    palette: {
      primary: "#00E5FF",
      secondary: "#0F172A",
      bg: "#090D16",
      surface: "#111827",
      text: "#F8FAFC",
      accent: "#38BDF8",
    },
    fonts: {
      display: "'Space Grotesk', sans-serif",
      body: "'Inter', sans-serif",
    },
    visualRules: [
      "Dark moody gym interior, matte-black bottle with glowing cyan LED hydration ring, high-contrast rim lighting",
    ],
    negativeRules: [
      "Never bright daylight, never clear/transparent plastic bottle, never cluttered pastel backgrounds",
    ],
    logoPath: "logo.svg",
    updatedAt: "2026-12-02T12:00:00.000Z",
  },
  {
    id: "pulseledger",
    name: "PulseLedger",
    tagline: "REAL-TIME TREASURY CLARITY",
    palette: {
      primary: "#10B981",
      secondary: "#1E293B",
      bg: "#0B1020",
      surface: "#131B2E",
      text: "#F8FAFC",
      accent: "#34D399",
    },
    fonts: {
      display: "'Space Grotesk', sans-serif",
      body: "'Inter', sans-serif",
    },
    visualRules: [
      "Clean slate fintech workspace, crisp emerald metric callout cards, calm editorial lighting",
    ],
    negativeRules: [
      "Never messy paper-covered desks, never neon pink/cyan cyberpunk",
    ],
    logoPath: "logo.svg",
    updatedAt: "2026-12-02T12:00:00.000Z",
  },
];

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSandboxedSrcDoc(
  templateHtml: string,
  tokensCss: string,
  brand: BrandKit,
  headline: string,
  subline: string,
): string {
  const safeName = escapeHtmlText(brand.name);
  const safeHeadline = escapeHtmlText(headline || brand.tagline);
  const safeSubline = escapeHtmlText(subline || brand.tagline);

  let html = templateHtml.replace(
    /<link\s+rel=["']stylesheet["']\s+href=["']\.\/tokens\.css["']\s*\/?>/i,
    `<style>${tokensCss}</style>`,
  );
  if (!html.includes(tokensCss)) {
    html = html.replace("</head>", `<style>${tokensCss}</style></head>`);
  }

  return html
    .replace(/\{\{BRAND_NAME\}\}/g, safeName)
    .replace(/\{\{HEADLINE\}\}/g, safeHeadline)
    .replace(/\{\{SUBLINE\}\}/g, safeSubline);
}

export function BrandManagerClient({
  initialBrands,
  initialBrandId,
  templates,
  mode,
}: BrandManagerClientProps) {
  const router = useRouter();
  const isUsingFallbackPresets = initialBrands.length === 0;
  const availableBrands = isUsingFallbackPresets
    ? FALLBACK_SANDBOX_BRANDS
    : initialBrands;

  const initialSelected =
    availableBrands.find((b) => b.id === initialBrandId) ?? availableBrands[0];

  const [selectedId, setSelectedId] = useState<string>(initialSelected.id);
  const [draft, setDraft] = useState<BrandKit>(initialSelected);
  const [headlineOverride, setHeadlineOverride] = useState(
    initialSelected.tagline,
  );
  const [sublineOverride, setSublineOverride] = useState(
    "Frame-verified multi-brand motion system",
  );
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    kind: "info" | "error";
    text: string;
  } | null>(
    initialBrandId &&
      !availableBrands.some((b) => b.id === initialBrandId)
      ? {
          kind: "error",
          text: `Brand "${initialBrandId}" was not found; showing "${initialSelected.name}".`,
        }
      : null,
  );
  const [creatingNew, setCreatingNew] = useState(false);

  const tokensCss = useMemo(() => compileTokensCss(draft), [draft]);

  function selectBrand(brand: BrandKit) {
    setCreatingNew(false);
    setSelectedId(brand.id);
    setDraft(brand);
    setHeadlineOverride(brand.tagline);
    setStatusMsg(null);
  }

  function startNewBrand() {
    setCreatingNew(true);
    setStatusMsg(null);
    setDraft({
      id: "new-brand",
      name: "New Brand",
      tagline: "BUILT WITH FRAMEGATE",
      palette: {
        primary: "#00E5FF",
        secondary: "#1E293B",
        bg: "#090D16",
        surface: "#111827",
        text: "#F8FAFC",
        accent: "#38BDF8",
      },
      fonts: {
        display: "'Space Grotesk', sans-serif",
        body: "'Inter', sans-serif",
      },
      visualRules: ["High-contrast editorial studio lighting"],
      negativeRules: ["No washed-out daylight", "No distorted text"],
      logoPath: "logo.svg",
      updatedAt: new Date().toISOString(),
    });
    setHeadlineOverride("BUILT WITH FRAMEGATE");
  }

  async function handleSaveBrand() {
    if (mode === "showcase") {
      setStatusMsg({
        kind: "info",
        text: "Showcase Mode: live color edits re-skin the sandboxed templates in real time! Run locally to persist to disk.",
      });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { error?: string; brand?: BrandKit };
      if (!res.ok) {
        setStatusMsg({
          kind: "error",
          text: data.error ?? "Failed to save brand",
        });
        return;
      }
      setCreatingNew(false);
      if (data.brand) {
        setSelectedId(data.brand.id);
        setDraft(data.brand);
      }
      setStatusMsg({
        kind: "info",
        text: `Saved brands/${draft.id}/brand.json & tokens.css`,
      });
      router.refresh();
    } catch (err) {
      setStatusMsg({
        kind: "error",
        text: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Brand Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            CSS Custom Property Brand Engine
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">
            Brand Kit Manager & Live Template Sandbox
          </h1>
          <p className="text-sm text-slate-400">
            Switch brands or tweak palette tokens below — all 3 HyperFrames
            HTML templates re-theme instantly inside sandboxed{" "}
            <code className="text-cyan-300">&lt;iframe srcDoc&gt;</code>{" "}
            containers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableBrands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => selectBrand(b)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                !creatingNew && selectedId === b.id
                  ? "border-cyan-400 bg-cyan-500/15 text-white"
                  : "border-[#232d42] bg-[#0e1422] text-slate-300 hover:border-slate-500"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: b.palette.primary }}
              />
              {b.name}
            </button>
          ))}
          {mode === "local" && (
            <button
              type="button"
              onClick={startNewBrand}
              className="px-3.5 py-2 rounded-xl border border-dashed border-[#364466] hover:border-cyan-400 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Brand Kit
            </button>
          )}
        </div>
      </div>

      {isUsingFallbackPresets && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200 flex items-center justify-between gap-3">
          <span>
            Showing built-in <strong>HydroPulse</strong> &{" "}
            <strong>PulseLedger</strong> sandbox presets (no brands seeded on
            disk yet).{" "}
            {mode === "local" &&
              "Click Save Brand Kit to persist a preset directly to brands/."}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Brand Token Editor */}
        <section className="xl:col-span-5 rounded-2xl border border-[#232d42] bg-[#0c121f] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              {creatingNew ? "New Brand Kit" : `Editing: ${draft.name}`}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const orig =
                    availableBrands.find((b) => b.id === selectedId) ??
                    availableBrands[0];
                  if (orig) selectBrand(orig);
                }}
                className="p-1.5 rounded-lg border border-[#232d42] text-slate-400 hover:text-white cursor-pointer"
                title="Reset changes"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleSaveBrand}
                disabled={saving}
                className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving
                  ? "Saving..."
                  : mode === "showcase"
                    ? "Preview Mode"
                    : "Save Brand Kit"}
              </button>
            </div>
          </div>

          {statusMsg && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                statusMsg.kind === "error"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : "border-cyan-500/35 bg-cyan-500/10 text-cyan-200"
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Brand ID (slug)</span>
              <input
                value={draft.id}
                disabled={!creatingNew && !isUsingFallbackPresets}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    id: e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, ""),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] font-mono text-cyan-300 disabled:opacity-60"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Brand Name</span>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Tagline / Preview Headline</span>
              <input
                value={headlineOverride}
                onChange={(e) => {
                  setHeadlineOverride(e.target.value);
                  setDraft({ ...draft, tagline: e.target.value });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Preview Subline</span>
              <input
                value={sublineOverride}
                onChange={(e) => setSublineOverride(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Display Font</span>
              <input
                value={draft.fonts.display}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    fonts: { ...draft.fonts, display: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] font-mono text-xs text-slate-200"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Body Font</span>
              <input
                value={draft.fonts.body}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    fonts: { ...draft.fonts, body: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] font-mono text-xs text-slate-200"
              />
            </label>
          </div>

          {/* Color Pickers */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-300">
              Palette Tokens (`--brand-*`)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(
                Object.keys(draft.palette) as Array<keyof BrandKit["palette"]>
              ).map((key) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-xl bg-[#070a11] border border-[#232d42] p-2 cursor-pointer"
                >
                  <input
                    type="color"
                    value={draft.palette[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          [key]: e.target.value.toUpperCase(),
                        },
                      })
                    }
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      {key}
                    </div>
                    <div className="text-xs font-mono text-slate-100 truncate">
                      {draft.palette[key]}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Visual & Negative Rules */}
          <div className="grid grid-cols-1 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">
                Visual Directives (one per line)
              </span>
              <textarea
                rows={2}
                value={draft.visualRules.join("\n")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    visualRules: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] text-xs text-slate-200"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">
                Negative Guardrails (one per line)
              </span>
              <textarea
                rows={2}
                value={draft.negativeRules.join("\n")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    negativeRules: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#070a11] border border-[#232d42] text-xs text-rose-200"
              />
            </label>
          </div>

          {/* Live Compiled tokens.css */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-cyan-300" />
              Compiled <code>tokens.css</code>
            </div>
            <pre className="rounded-xl bg-[#070a11] border border-[#1d263b] p-3 text-[11px] font-mono text-cyan-200 overflow-x-auto leading-relaxed">
              {tokensCss}
            </pre>
          </div>
        </section>

        {/* Right: Sandboxed Iframe Live Template Previews */}
        <section className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-cyan-300" />
              Sandboxed HyperFrames Template Previews ({templates.length})
            </h2>
            <div className="inline-flex rounded-lg border border-[#232d42] bg-[#0c121f] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setAspect("9:16")}
                className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                  aspect === "9:16"
                    ? "bg-cyan-400 text-slate-950 font-semibold"
                    : "text-slate-400"
                }`}
              >
                9:16
              </button>
              <button
                type="button"
                onClick={() => setAspect("16:9")}
                className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                  aspect === "16:9"
                    ? "bg-cyan-400 text-slate-950 font-semibold"
                    : "text-slate-400"
                }`}
              >
                16:9
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {templates.map((tpl) => {
              const srcDoc = buildSandboxedSrcDoc(
                tpl.html,
                tokensCss,
                draft,
                headlineOverride,
                sublineOverride,
              );
              return (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-[#232d42] bg-[#0c121f] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">
                      {tpl.title}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {tpl.id}
                    </span>
                  </div>
                  <div
                    className={`w-full rounded-xl overflow-hidden border border-[#1d263b] bg-black ${
                      aspect === "9:16" ? "aspect-[9/16]" : "aspect-video"
                    }`}
                  >
                    <iframe
                      title={`${draft.name} - ${tpl.title}`}
                      sandbox="allow-scripts"
                      srcDoc={srcDoc}
                      className="w-full h-full border-0"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
