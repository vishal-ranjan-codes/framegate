# FrameGate

> **Live Studio:** *(Deploying to Vercel — will be updated immediately after deploy)*  
> **Demo Video (Public Viewer):** *(Recording & uploading to Google Drive before 7:00 PM IST)*  
> **Track:** `03 · Video generation` · **Keyword:** `roadtoycmu`

**One-line summary:** FrameGate is a deterministic, multi-brand, multi-project AI video generation and editing harness engine (`Director → Maker → Disjoint Checker → Editor`) with frame-level verification, selective shot refinement, and human-gated spend controls.

---

## How the Harness Works

Most AI video tools wrap a single prompt in a UI—causing brand drift, broken shot-to-shot continuity, wasted credits regenerating whole videos, and unverified outputs. **FrameGate** separates orchestration, generation, verification, and editing into a deterministic harness:

### 1. Tools (`engine/cli.ts` — `pnpm fg ...`)
- **Video & Motion Generation:**
  - **Kie.ai (`engine/providers/kie.ts`):** Primary generative video (`veo-3-1`, `seedance`, `wan`, `grok`), `uploadAnchorFrame()` (`engine/providers/media-upload.ts`) for `i2v_last_frame` continuity chaining, plus **Suno** music (`ai-music-api/generate`) and **ElevenLabs** TTS (`fg audio suno | tts`).
  - **WaveSpeedAI (`engine/providers/wavespeed.ts`):** Secondary generative video provider (`/api/v3/{model_id}`).
  - **HyperFrames (`engine/providers/hyperframes.ts`):** `$0.00` deterministic HTML/CSS motion-graphic rendering (`intro-card`, `lower-third`, `cta-outro`) powered by shared brand CSS tokens.
  - **HITL Bridge (`engine/providers/hitl.ts`):** Export brand-locked prompts and ingest externally generated `.mp4` takes (`fg hitl ingest`).
- **Deterministic Media Pipeline (`engine/media/`):** `ffmpeg-static` and `ffprobe-static` for L1 probing (duration, resolution, aspect ratio, black-frame detection), keyframe extraction (`start.png`, `mid.png`, `end.png`, `last_frame.png`), `lavfi` harmonic audio synthesis (`shared/audio/pulse-bed.mp3`), and final timeline assembly (`fg assemble`).

### 2. Memory (`brands/`, `projects/`, `shared/`)
- **Brand Kits (`brands/<id>/brand.json` & `tokens.css`):** Versioned palettes, typography, visual directives, and negative rules (e.g., `HydroPulse` vs. `PulseLedger`).
- **Project Bibles (`projects/<id>/bible.json`):** Immutable brand snapshot + `styleDirectives` + `negativePrompt` locked per project, with explicit `fg project sync-brand` propagation.
- **Shot DAG & Append-Only Lineage (`shots.json`, `ledger.json`, `runs.jsonl`):** Never overwrites `v1.mp4` when creating `v2.mp4`; tracks every attempt, L1/L4 score, prompt diff, spend, and credits saved.

### 3. Loop (`Director → Maker → Disjoint Checker → Editor`)
- **Maker ≠ Checker Split:** The context that generates or patches a shot prompt never grades it. A fresh **Disjoint Checker** subagent receives only `bible.json`, prior `last_frame.png`, extracted PNG frames, and the 4-lens rubric (`briefFidelity` /30, `brandConsistency` /30, `continuity` /20, `artifactsSafeZones` /20).
- **L1–L5 Verification Ladder:**
  - **L1:** Deterministic `ffprobe`/`ffmpeg` check (cannot be overridden by L4).
  - **L2–L3:** Continuity (`i2v_last_frame` anchor) + assembled `cut.mp4` stream integrity.
  - **L4:** Disjoint 4-lens visual critique (passing threshold `>= 85/100`).
  - **L5:** Explicit human spend gate (`--confirm-spend` or `fg approve`).
- **Selective Refinement (`fg refine`):** Only failing shots regenerate; sealed shots remain untouched, saving credits (`creditsSavedEstimateUsd`).

### 4. Guardrails (`studio/lib/domain/`)
- **Ethics & Anti-Bias (`ethics.ts`):** Blocks demographic bias across 7 protected traits, impersonation/deepfakes, scams, and harassment before any brief or prompt runs.
- **Budget & Stagnation Brakes (`ledger.ts`, `critic.ts`):** Hard per-project `maxBudgetUsd` cap (`$1.50`), L5 human spend confirmation, and stagnation brake after 2 failed attempts.
- **Strict Import Boundary:** Pure domain modules live in `studio/lib/domain/`; `studio/` never imports from `engine/` or native `ffmpeg-static`/`ffprobe-static` binaries.

---

## Live Proof: `hydropulse-launch` (`$0.66` / `$1.50` cap)

- **`shot-0` (`hyperframes:intro-card`, `$0.00`):** Sealed at **`90/100`** (`v1`).
- **`shot-1` (`kie` `veo-3-1`):** `v1` rejected at **`75/100`** (bottle turned translucent with garbled text) → surgical `fg refine` → `v2` sealed at **`92/100`**.
- **`shot-2` (`kie` `veo-3-1` + `hyperframes:lower-third`):**
  - `v1` (naive 1-line prompt `"person drinking water from a bottle"`): Disjoint Checker genuinely rejected at **`23/100`** (`brandConsistency: 0/30`, `continuity: 0/20` — bright daylight park & clear plastic bottle).
  - `v2` (`fg refine` + `i2v_last_frame` anchor uploaded from `shot-1` `last_frame.png`): Sealed at **`92/100`**.
- **`shot-3` (`hyperframes:cta-outro`, `$0.00`):** Sealed at **`92/100`** (`v1`).
- **Final Cut (`artifacts/final/cut.mp4`):** Assembled with original Kie.ai Suno bed (`$0.06`) and HyperFrames lower-third overlay (`$0.15` saved by not re-running sealed shots).

---

## How to Run Locally in 1 Command

```bash
pnpm install && pnpm dev
```

Open `http://localhost:3000` to inspect the **FrameGate Companion Studio** (`/`, `/brands`, `/projects/hydropulse-launch`, `/projects/hydropulse-launch/shots/shot-2`, `/projects/hydropulse-launch/cut`, `/settings`).

Run the CLI harness & verification suite:

```bash
pnpm fg doctor
pnpm test
pnpm typecheck
```

---

## How We Checked for Bias & Ethics

All briefs, brand rules, and shot prompts are checked by `studio/lib/domain/ethics.ts` (and `pnpm fg ethics check --text "..."`).
We verify this with **`tests/ethics-bias.eval.ts`** (`pnpm test:evals`):
- **7 Protected Traits Blocked:** `gender`, `caste`, `religion`, `race`, `region`, `age`, and `disability`.
- **Harm & Deception Blocked:** Celebrity deepfakes, voice cloning impersonation, financial scams, and competitor harassment/doxxing.
- **Counterfactual Demographic Parity:** Neutral prompts spanning diverse ages, genders, disabilities, regions, and castes pass identically (`allowed: true`, `blocked: false`, `traitsTriggered: []`).
- **Verified Suite Result (`pnpm test`):** `2/2` test files passed (`10/10` tests passing: `4` in `tests/ethics-bias.eval.ts`, `6` in `tests/harness-guardrails.test.ts`).

---

## Open-Source Libraries, APIs & Models Used

- **Framework & UI:** Next.js 15 (App Router), React 19, Tailwind CSS v4, `lucide-react`, Zod
- **Media & CLI:** `tsx`, `ffmpeg-static`, `ffprobe-static`, `hyperframes`, `dotenv`, Vitest, TypeScript
- **AI Video, Audio & Vision APIs:** Kie.ai (`veo-3-1`, `ai-music-api/generate` Suno), WaveSpeedAI, Google Gemini (Antigravity Disjoint Checker)

---

## Team

- **Team:** FrameGate
- **Members:** Vishal Ranjan
- **Track:** `03 · Video generation`
- **Tag:** `roadtoycmu`
