---
name: create-video
description: >-
  Guided, zero-CLI video creation wizard for FrameGate. Use when the user invokes
  /create-video or asks to create, generate, or make a new video, ad, reel, or
  product launch video in natural language.
---

# Create Video (Guided Creative Wizard)

You are guiding a user through creating a video in **FrameGate** without exposing any command-line details. Run all `pnpm fg ...` commands silently under the hood, track progress with `update_steps`, and use `ask_question` for key creative and spend decisions.

> **Hard Rule:** Never ask the user to run a terminal or `pnpm fg ...` command. Execute everything on their behalf.

## Step 1 — Pre-flight & Brand Selection
1. Silently run `pnpm fg doctor` and `pnpm fg brand list`.
   - If `doctor` reports missing dependencies or API keys, explain in plain English and offer to continue in **`$0` Free Preview mode** (`hyperframes` / `--dry-run`) or pause so they can add keys to `.env`.
2. If the user hasn't already specified a brand and video concept, use `ask_question` to gather:
   - **Brand:** List available brands from `pnpm fg brand list`, plus `"Create a new brand"` (if chosen, follow the `brand-kit` skill flow first).
   - **Render Mode:**
     - `Free Preview ($0)` — HyperFrames motion graphics + dry-run/local audio
     - `AI Video (Paid Providers)` — Kie.ai / WaveSpeedAI + HyperFrames overlays (with L5 spend approval before any charge)
   - **Video Goal / Format** (if not given in their prompt): e.g., `Product Launch (15s)`, `Social Reel`, `Explainer`, or `Custom`.

## Step 2 — Ethics & Project Initialization
1. Silently run `pnpm fg ethics check --text "<user brief>"`.
   - If blocked, explain why in plain language and stop immediately.
2. Slugify a short project ID (e.g., `hydropulse-summer-launch`) and silently run:
   ```bash
   pnpm fg project init --id <projectId> --title "<title>" --brand <brandId> --brief "<brief>"
   ```
   *(If custom shot DAG edits are needed in `projects/<projectId>/shots.json`, follow `.agents/skills/framegate/SKILL.md`.)*

## Step 3 — Storyboard & L5 Human Spend Gate
1. Silently run `pnpm fg status <projectId>` to inspect `readyShotIds` and the estimated cost.
2. Present a clean, human-readable **Storyboard Summary** (shots, durations, providers, and estimated USD cost).
3. **Mandatory L5 Spend Gate:** Before any paid provider (`kie`, `wavespeed`, Suno, ElevenLabs) runs, ask for explicit approval via `ask_question`:
   - `"Approve estimated spend ($X.XX) and generate shots"`
   - `"Switch to Free $0 Preview (--dry-run / HyperFrames)"`
   - `"Adjust storyboard first"`
   - Only run `pnpm fg approve <projectId> <spendId>` or pass `--confirm-spend` after the user clicks Approve.

## Step 4 — Generate & Disjoint Quality Check
Read `.agents/skills/framegate/SKILL.md` and execute Stages 2 & 3 silently:
1. Generate independent shots first (`hyperframes`, independent `generative_ai`), then sequential `i2v_last_frame` shots only after upstream shots are `sealed` with `last_frame.png`.
2. For each generated shot:
   - Run `pnpm fg inspect <projectId> <shotId>`.
   - Spawn a **fresh Checker subagent** (passing ONLY `projects/<projectId>/bible.json`, extracted PNGs, prior `last_frame.png` if any, and `.agents/skills/framegate/references/critic-rubric.md`).
   - Record scores with `pnpm fg critique ...`.
   - If L1 passed and score passes → `pnpm fg seal <projectId> <shotId>`.
   - If rejected → perform one surgical `pnpm fg refine ...` and regenerate **only** that shot.
   - If `stalled` or `exhausted`, show the extracted keyframes and ask the user how they'd like to adjust (or invoke `/refine-shot`).

## Step 5 — Assemble & Deliver
1. Optionally add audio (`pnpm fg audio synth` for `$0` local bed, or Suno/TTS if approved).
2. Run `pnpm fg assemble <projectId>` to produce `projects/<projectId>/artifacts/final/cut.mp4`.
3. Present the user with:
   - Clickable link to the final video `cut.mp4`
   - Per-shot quality scores and total spend
   - An offer to open the visual **Companion Studio** (`/studio`) or tweak any individual shot (`/refine-shot`).
