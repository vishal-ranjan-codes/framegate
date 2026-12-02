# Phase 3 — Next.js (App Router + React 19) Companion Studio

> **Goal:** Build the **FrameGate Companion Studio** in `studio/` using **Next.js (App Router + React 19)** with a **Dual-Mode Storage Adapter** (`VERCEL !== '1'` local FS vs. `VERCEL === '1'` showcase mode), respecting the strict import boundary (zero imports outside `studio/`), and shipping crisp, high-craft UI views within the tightened P0 scope.  
> **Depends On:** Phase 1, Phase 2, `OQ-E [LOCKED]`  
> **Target Window:** **6:02 – 6:20 PM IST** (~18 minutes)

---

## 1. Strict Vercel Import Boundary & Dual-Mode Storage (`studio/lib/storage.ts`)

- `studio/` imports shared domain logic ONLY from `@/lib/domain/*` (`studio/lib/domain/schemas.ts`, `brand-tokens.ts`, `ethics.ts`, `ledger.ts`). Zero imports from `../engine/`.
- **Local Studio Mode (`process.env.VERCEL !== '1'`):** Server Components & Route Handlers read/write `../brands/`, `../projects/`, `../shared/`, `../providers.json`, stream local `.mp4`/`.png` via `/api/media`, and trigger `fg` CLI actions safely (with L5 Spend Confirmation modal).
- **Vercel Showcase Mode (`process.env.VERCEL === '1'`):** Serves committed showcase data (`studio/public/showcase/manifest.json`, `HydroPulse` + `PulseLedger` JSONs, PNG frames, `cut.mp4`) and powers interactive client tools (live Brand CSS-Token editor, live Ethics/Bias & Budget Guardrail tester, v1-vs-v2 inspection).

---

## 2. Tightened P0 Studio Routes (`studio/app/`)

*(To hit 6:20 PM IST cleanly, `/library` UI page is deferred to P1 stretch and provider status lives inside a clean `/settings` view or drawer.)*

| Route | View & Core P0 Features |
| :--- | :--- |
| `/` | **DaVinci-Style Studio Workspace:** Multi-project grid (status badges, Cost per Sealed Shot, Credits Saved), *"New Project"* form/modal (pick Brand Kit, enter Brief, budget cap, runs live `ethics.ts` check), and quick navigation to `/brands` & `/settings`. |
| `/brands` & `/brands/[brandId]` | **Brand Kit Manager & Sandboxed Live Preview:** Create/edit Brand Kits (`brand.json` → live `tokens.css`), toggle **`HydroPulse` ↔ `PulseLedger`** (or edit primary/bg color pickers live) and render the 3 `shared/templates/` (`intro-card`, `lower-third`, `cta-outro`) inside a **sandboxed `<iframe srcDoc>` with injected `tokens.css`** (zero React 19 / Next.js SSR custom-element hydration issues!). |
| `/projects/[projectId]` | **Project Mission Control:** Locked `bible.json` summary + *"Sync Brand Updates"* button, **Budget & Video CAC Gauge** (`spentUsd` / `maxBudgetUsd` + `creditsSavedEstimateUsd`), Shot DAG Swimlanes (`SEALED`, `INSPECTING`, `REFINED v2`, `AWAITING_HITL`, `STALLED`), and interactive **Ethics & Budget Guardrail Tester**. |
| `/projects/[projectId]/shots/[shotId]` | **v1 vs v2 Critique & HITL Inspector:** Side-by-side `v1.mp4` vs `v2.mp4` video players, extracted PNG keyframes (`start`, `mid`, `end`, `last`), L1 deterministic `ffprobe` badge vs L4 4-Lens score breakdown, surgical **Prompt Diff** view, and **HITL `.mp4` Dropzone** + *"Copy Brand-Locked Prompt"* button. |
| `/projects/[projectId]/cut` | **Final Cut & Audit Telemetry:** Full `artifacts/final/cut.mp4` player + download button, shot timeline breakdown, and append-only `runs.jsonl` event & cost ledger table. |
| `/settings` | **Provider Hub & Harness Config:** Shows connected provider modes (`WaveSpeedAI`, `Kie.ai`, `HyperFrames`, `HITL Bridge`) and env configuration status (never exposing raw secrets). |

---

## 3. Phase 3 Verification & Exit Gate

- [x] `pnpm --filter studio build` passes with **0 errors** in both standard mode and `VERCEL=1` mode.
- [x] Local server renders `/`, `/brands`, `/projects/[id]`, `/projects/[id]/shots/[shotId]`, `/projects/[id]/cut`, and `/settings` with zero console/hydration errors and verified `/api/media` HTTP 200/206 streaming.
- [x] Sandboxed `<iframe srcDoc>` Brand Kit preview re-themes live when switching `HydroPulse ↔ PulseLedger` or editing palette colors.
- [x] Ethics Guardrail Tester blocks biased/harmful prompt live in UI (`BLOCK`) and passes neutral counterfactual prompt (`PASS`).
