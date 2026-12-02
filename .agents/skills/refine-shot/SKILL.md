---
name: refine-shot
description: >-
  Interactive shot doctor for FrameGate. Use when the user invokes /refine-shot
  or asks to fix, tweak, re-shoot, or improve a specific shot in an existing
  video project without regenerating the whole video.
---

# Refine Shot (Selective Shot Doctor)

Help the user fix a single shot in plain English while preserving all other sealed shots (saving credits and maintaining continuity).

> **Hard Rule:** Never ask the user to run `pnpm fg ...` commands. Enforce **Maker ≠ Checker** (spawn a fresh Checker subagent after regenerating) and **L5 Spend Gate** before any paid regeneration.

## Flow
1. **Identify Project & Shot:**
   - Silently run `pnpm fg project list` (and `pnpm fg status <projectId>` for the active/selected project).
   - If unclear which shot to refine, list the shots in plain language and ask the user via `ask_question`.
2. **Show Current State:**
   - Show the shot's current prompt, latest Checker score/defects, and clickable links to its extracted keyframes (`start.png`, `mid.png`, `end.png`).
3. **Translate Feedback into a Single-Variable Patch:**
   - Take the user's plain-English feedback (e.g., *"make the lighting warmer"* or *"keep the logo centered"*) and craft a single, surgical prompt adjustment.
   - Silently run `pnpm fg ethics check --text "<updated prompt>"`.
   - Silently run:
     ```bash
     pnpm fg refine <projectId> <shotId> --prompt "<new prompt>" --diff "<what changed>" --defects "<addressed defect>"
     ```
4. **L5 Spend Gate & Regenerate:**
   - If the shot uses a paid provider (`kie`, `wavespeed`), ask for explicit spend confirmation via `ask_question` before regenerating.
   - Run `pnpm fg generate <projectId> <shotId> ...` (creating `v2.mp4`, `v3.mp4`, etc. — never overwriting prior versions).
5. **Disjoint Re-Verification & Re-Assembly:**
   - Run `pnpm fg inspect <projectId> <shotId>`.
   - Spawn a **fresh Checker subagent** with only `bible.json`, extracted PNGs, prior `last_frame.png`, and `.agents/skills/framegate/references/critic-rubric.md`.
   - Record with `pnpm fg critique ...`. If passed, run `pnpm fg seal <projectId> <shotId>` and offer to re-assemble `cut.mp4` (`pnpm fg assemble <projectId>`).
