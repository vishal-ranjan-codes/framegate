---
name: framegate
description: Orchestrate multi-brand, multi-project AI video generation and editing through FrameGate's Director-Maker-Checker-Editor harness loop.
---

# FrameGate Orchestration Skill

> **User-Facing Entry Points:** For interactive, zero-CLI user flows, prefer `/create-video`, `/brand-kit`, `/refine-shot`, or `/studio`. Never ask the user to type `pnpm fg ...` commands—run them silently and surface decisions via `ask_question`.

## Stage 1 — Director (Direction & Guardrails)
1. Verify or create the target Brand Kit (`pnpm fg brand list` / `create`).
2. Run pre-flight ethics check on the user's brief (`pnpm fg ethics check --text "..."`). Halt immediately if blocked.
3. Initialize project (`pnpm fg project init`), which snapshots `brand-snapshot/` (`brand.json`, `tokens.css`), compiles `bible.json`, and creates the Shot DAG in `shots.json`.
4. Inspect `pnpm fg status <projectId>` to get `readyShotIds` and estimated cost. Present the cost estimate and obtain **L5 Human Spend Approval** (`pnpm fg approve` or `--confirm-spend`) before any paid generation.

## Stage 2 — Makers (Parallel Independent + Sequential I2V)
- Read `references/provider-guide.md` when configuring or debugging providers.
- Run independent `readyShotIds` (`hyperframes` motion cards, independent `generative_ai` shots) first.
- Never run an `i2v_last_frame` dependent shot until its upstream `dependsOn` shot is `sealed` with `last_frame.png`.

## Stage 3 — Disjoint Checker Swarm (Maker ≠ Checker)
1. Run deterministic L1 audit & keyframe extraction:
   `pnpm fg inspect <projectId> <shotId>`
2. Spawn a **fresh Checker subagent** (no Director reasoning history!) providing ONLY:
   - `projects/<projectId>/bible.json`
   - Extracted PNGs (`start.png`, `mid.png`, `end.png`) + prior shot's `last_frame.png` (if any)
   - `references/critic-rubric.md`
3. Record the Checker's scores via `pnpm fg critique <projectId> <shotId> ...`.
4. **Branch:**
   - If L1 passed AND `totalScore >= 80` → `pnpm fg seal <projectId> <shotId>`.
   - If rejected (`< 80`) → `pnpm fg refine <projectId> <shotId> --prompt "..." --diff "..." --defects "..."` (single-variable surgical change), then regenerate ONLY that failing shot. Never re-shoot sealed shots.
   - If Stagnation Brake (`stalled`) or retry ceiling (`exhausted`) triggers → halt and escalate to human (`hitl` or prompt adjustment).

## Stage 4 — Editor (Hybrid Assembly)
1. Read `references/hyperframes-guide.md` if authoring custom `overlays/` HTML templates.
2. Run `pnpm fg assemble <projectId>` to apply lower-third brand overlays, mix `shared/audio/pulse-bed.mp3`, stitch sealed shots, and verify L3 output at `artifacts/final/cut.mp4`.
3. Only promote verified brand-agnostic (`var(--brand-*)`, zero hardcoded hex) overlays via `pnpm fg library promote`.
