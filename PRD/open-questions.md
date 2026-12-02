# FrameGate — Open Questions (`PRD/open-questions.md`)

> **Status:** **ALL LOCKED** (`OQ-A` through `OQ-F` locked & audit-adjusted on `2026-12-02 17:22 IST`). Ready for Phase-by-Phase Execution starting with Phase 1.

---

## OQ-A — P0 Audio Scope (Affects Phase 2 & Phase 4)
- **Status:** `[LOCKED — Option 1]`
- **Decision:** Ship P0 with a **100% original locally synthesized `shared/audio/pulse-bed.mp3`** (generated via `ffmpeg-static` `lavfi` harmonic audio synthesis) + FFmpeg fade/mix + HyperFrames kinetic text/captions. Treat AI voiceover TTS (`kokoro-js` or WaveSpeed/Kie TTS) + `Kie.ai Suno` music as **P1 Stretch**.

---

## OQ-B — Primary Live Video Generation Provider & Model (Affects Phase 2 & Phase 4)
- **Status:** `[LOCKED — Option 1]`
- **Decision:** **WaveSpeedAI** as primary (`wan` / `seedance` fast 5s 720p endpoint via `/api/v3/{model_id}`), **Kie.ai** as secondary/fallback (`/api/v1/jobs/createTask`), with `uploadAnchorFrame()` for `i2v_last_frame` chaining, and **HyperFrames** (`$0`) for intro/lower-third/CTA + `--dry-run` testing.

---

## OQ-C — HyperFrames Local CLI Verification & Fallback Policy (Affects Phase 1 & Phase 2)
- **Status:** `[LOCKED — Option 1]`
- **Decision:** Run `npx hyperframes doctor` at the very start of **Phase 1** (with `ffmpeg-static` and `ffprobe-static` prepended to `PATH`). If it passes, use **HyperFrames** for motion-graphic shots + hybrid `<video>` overlays; if headless Chrome fails on Windows, `composer.ts` automatically falls back to **FFmpeg filter overlays** (`drawtext`/`overlay`) for MP4 export while keeping sandboxed `<iframe srcDoc>` HTML templates for Studio UI live previews.

---

## OQ-D — Disjoint L4 Vision Critic Default Mode (Affects Phase 2 & Phase 4)
- **Status:** `[LOCKED — P0 Tightened]`
- **Decision:** **Agent / Subagent Disjoint L4 Inspection in P0 (`Maker ≠ Checker`).** Inside Antigravity / Claude Code, `SKILL.md` directs the Director to spawn a fresh **Checker subagent** (receiving only `bible.json`, prior `last_frame.png`, extracted PNGs, and the 4-lens rubric—no maker reasoning). `--vision-api gemini` stateless CLI fallback is deferred to **P1 Stretch** to keep the ~95-minute sprint razor-sharp.

---

## OQ-E — Next.js Studio Location & Vercel Import Boundary (Affects Phase 1, Phase 3 & Phase 5)
- **Status:** `[LOCKED — Audit Fixed]`
- **Decision:** Keep Next.js inside `studio/` as a pnpm workspace package with Vercel **Root Directory** set to `studio`. All zero-binary domain modules (`schemas.ts`, `ethics.ts`, `brand-tokens.ts`, `ledger.ts`) live inside **`studio/lib/domain/`**; `engine/` imports from `../studio/lib/domain/...`, **never the reverse** (`ffmpeg-static`/`ffprobe-static` never touch `studio/`). Copy showcase assets into `studio/public/showcase/` during Phase 4, and ensure `.gitignore` explicitly allows `!studio/public/showcase/**/*.mp4`.

---

## OQ-F — P1 Stretch Scope Order (If Ahead of Schedule After Phase 4)
- **Status:** `[LOCKED — Audit Updated]`
- **Decision:** Execute P1 stretch items only after P0 passes all `RTY-BRIEF.md` gates, in this order:
  1. `--vision-api gemini` stateless CLI L4 fallback
  2. `engine/mcp-server.ts` thin MCP wrapper over `engine/core/`
  3. Dedicated `/library` UI page + `fg library promote` button
  4. AI voiceover TTS / `Kie.ai Suno` music bed
