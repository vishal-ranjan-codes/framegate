# FrameGate — Product Requirements & Phased Development Plan

> **Product:** **FrameGate** — *AI Video Generation & Editing Harness Engine (multi-brand, multi-project, frame-verified)*  
> **Event:** Road to YC Buildathon #2 (`roadtoycmu`) · Track `03 · Video generation`  
> **Repo:** `d:\Website\framegate` (`https://github.com/vishal-ranjan-codes/framegate.git`)  
> **Start Commit:** `38cdab3b2b057e6b13028f145dadd60bdd562888` (`rty: start · FrameGate · 2026-12-02T10:21:26Z`)  
> **Hard Deadline:** `2026-12-02 19:15 IST` (7:15 PM IST) — Phases 1–3 complete; Phase 4 in progress; Phase 6 (GSAP Motion & Hybrid) + Phase 5 (Vercel Deploy & Demo Video) before 7:15 PM.

---

## 1. Purpose of This `PRD/` Directory

This folder is the single source of truth for implementing **FrameGate** phase by phase, one phase at a time.
- **`open-questions.md`** tracks architectural decisions (`OQ-A`–`OQ-F`, all locked).
- **`phase-1-*.md` … `phase-5-*.md`** break the build into sequential milestones with exact file paths, import boundaries, CLI commands, verification gates, and exit criteria.

---

## 2. Locked Architectural Decisions

| Area | Decision |
| :--- | :--- |
| **Web Studio & Import Boundary** | **Next.js (App Router + React 19)** in `studio/` (`Root Directory: studio` on Vercel). Pure zero-binary domain modules (`schemas.ts`, `ethics.ts`, `brand-tokens.ts`, `ledger.ts`) live in **`studio/lib/domain/`**; `engine/` imports from `../studio/lib/domain/...`, **never the reverse** (`ffmpeg-static`/`ffprobe-static` stay strictly inside `engine/`). |
| **Orchestration** | Markdown-steered **Director → Maker → Disjoint Checker → Editor** loop (`AGENTS.md`, `CLAUDE.md`, `.agents/skills/framegate/SKILL.md`) inside Antigravity / Claude Code / Codex / OpenCode. |
| **Agent Tool Interface** | **CLI-first (`fg ...` executed via `tsx`)** backed by pure TS core (`engine/core/` + `studio/lib/domain/`). Thin MCP server (`engine/mcp-server.ts`) & external MCP clients are P1 stretch. |
| **Media & Overlays** | Bundled **`ffmpeg-static` + `ffprobe-static`** (L1 audit, keyframe dump, `lavfi` ambient bed synthesis, audio mix, stitch) + **HyperFrames** (Apache 2.0 HTML/CSS/GSAP consuming `tokens.css`). |
| **Verification & Brakes** | **L1–L5 Video Verification Ladder**, **Maker ≠ Checker** disjoint inspection, **5 Named Terminal States**, `maxRetriesPerShot: 2`, `stagnationBrake`, and `ledger.maxBudgetUsd`. |
| **Multi-Brand & Multi-Project** | DaVinci-style workspace (`brands/`, `shared/`, `projects/`), CSS Custom Properties (`tokens.css`), per-project `brand-snapshot/` + *"Sync Brand Updates"*, sandboxed `<iframe srcDoc>` live template preview in `/brands`, Project-First → Quality-Gated Promotion to `shared/`. |
| **Demo Brand Kits** | Dual showcase: **`HydroPulse`** (D2C Matte-Black + Electric Cyan, full live v1→v2 cut focusing on **`shot-2`**) + **`PulseLedger`** (YC Fintech Slate + Emerald, live multi-brand template re-skinning). |
| **P0 Audio Scope (`OQ-A`)** | Kie.ai Suno Music (`ai-music-api/generate`) + optional Kie.ai ElevenLabs TTS (`v4-turbo`) with FFmpeg ducking (behind L5 `--confirm-spend`), plus locally synthesized `shared/audio/pulse-bed.mp3` as `$0` dry-run fallback. |
| **Primary Providers (`OQ-B`)** | **Kie.ai** primary (`veo-3-1` `veo3_lite` `$0.15/clip`, `seedance-2-mini`, `wan/2-2-a14b`, `grok-imagine`) + **WaveSpeedAI** secondary/fallback + **HyperFrames** (`$0`) for motion/dry-run + **HITL Bridge**. |
| **HyperFrames Policy (`OQ-C`)** | Run `npx hyperframes doctor` at start of Phase 1 (injecting `ffmpeg-static` into `PATH`); automatic FFmpeg filter-graph fallback in `composer.ts` if headless Chrome stalls. |
| **L4 Critic Mode (`OQ-D`)** | Agent/Subagent disjoint L4 inspection in P0 (`Maker ≠ Checker` over extracted PNGs + rubric); `--vision-api gemini` CLI fallback deferred to P1 stretch. |
| **P0 vs P1 Scope Tightening** | Defer `/library` UI page and `--vision-api` to P1 stretch; combine `/providers` into a `/settings` drawer/view if needed to hit **6:20 PM** target for Phases 1–3. |
| **Mandatory Ethics Gate** | `studio/lib/domain/ethics.ts` + `tests/ethics-bias.eval.ts` (7 protected traits, anti-impersonation/harm, counterfactual parity) + L5 human spend confirmation (`--confirm-spend` / UI modal). |

---

## 3. Phase Roadmap & Status Tracker (~95 Min Total)

| Phase | Document | Focus | Target Window | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | [phase-1-core-engine-and-guardrails.md](./phase-1-core-engine-and-guardrails.md) | `hyperframes doctor`, `studio/lib/domain/` (`schemas`, `brand-tokens`, `ethics`, `ledger`), `engine/core/` (`brand`, `project`, `dag`), `tsx`-based `fg` CLI | **5:22 – 5:42 PM** (20m) | `DONE` |
| **Phase 2** | [phase-2-providers-media-and-steering.md](./phase-2-providers-media-and-steering.md) | WaveSpeedAI/Kie (with `uploadAnchorFrame()`)/HyperFrames/HITL, `ffmpeg-static` L1 + `pulse-bed.mp3` `lavfi` synthesis + composer, templates, steering, Vitest evals | **5:42 – 6:02 PM** (20m) | `DONE` |
| **Phase 3** | [phase-3-nextjs-companion-studio.md](./phase-3-nextjs-companion-studio.md) | Next.js App Router + React 19 Studio, Dual-Mode storage, `<iframe srcDoc>` Brand CSS preview, `shot-2` v1-vs-v2 Inspector, Bias Tester, `/settings` | **6:02 – 6:20 PM** (18m) | `DONE` |
| **Phase 4** | [phase-4-demo-brands-and-e2e-run.md](./phase-4-demo-brands-and-e2e-run.md) | Seed `HydroPulse` + `PulseLedger`, live `shot-2` v1-fail → v2-seal → `cut.mp4` run, `showcase:sync`, `pnpm test` | **6:20 – 6:40 PM** (20m) | `DONE` |
| **Phase 5** | [phase-5-vercel-deploy-and-submission.md](./phase-5-vercel-deploy-and-submission.md) | Finalize `README.md` (GitHub repo as live link + 1-cmd `pnpm install && pnpm dev` + demo video + `roadtoycmu` + bias evals), push `main`, record 1–2m demo video, incognito check | **Before 7:15 PM** | `PENDING` |
| **Phase 6** | [phase-6-hyperframes-motion-and-hybrid.md](./phase-6-hyperframes-motion-and-hybrid.md) | Seekable GSAP animations on `shared/templates/`, 3 new SaaS/hybrid templates (`kinetic-hook`, `ui-callout-card`, `metric-callout`), true `<video class="clip">` hybrid compositing & `xfade` | **~10–12m** (Pre-Demo or Post-Submit) | `PENDING` |

---

## 4. Non-Negotiable `RTY-BRIEF.md` Compliance Checklist

- [x] Public GitHub repo (`https://github.com/vishal-ranjan-codes/framegate.git`)
- [x] Unchanged `RTY-BRIEF.md` in root, `START.md` + `README.md` (`roadtoycmu`) in first commit `38cdab3`
- [ ] Registration verified at `https://rty-register-2.vercel.app`
- [ ] `studio/lib/domain/ethics.ts` + `tests/ethics-bias.eval.ts` passing & documented in `README.md`
- [ ] Human spend confirmation enforced before any paid API call
- [ ] `.env.example` committed; zero secrets in repo
- [ ] `.gitignore` allows `!studio/public/showcase/**/*.mp4` for Vercel deployment
- [ ] GitHub Repo Link (serving as Live Link per organizer) + public Google Drive Demo Video (*Anyone with the link: Viewer*) + 1-command run at top of `README.md` before **7:15 PM IST**
