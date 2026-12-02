# Phase 2 — Providers, Media Pipeline, Templates, Agent Steering & Evals

> **Goal:** Implement pluggable video adapters (`WaveSpeedAI` primary, `Kie.ai` secondary, `HyperFrames` `$0`, `HITL` Bridge) with `uploadAnchorFrame()` for `i2v_last_frame`, bundled `ffmpeg-static` L1 inspection & `lavfi` synthesis for `shared/audio/pulse-bed.mp3`, L4 Critic & Stagnation/Refinement engine, Hybrid Assembly (`composer.ts` + `audio.ts`), starter `shared/templates/`, Markdown agent steering (`AGENTS.md` / `SKILL.md`), and Vitest evals (`tests/ethics-bias.eval.ts`, `tests/harness-guardrails.test.ts`).  
> **Depends On:** Phase 1 + `OQ-A`–`OQ-D [LOCKED]`  
> **Target Window:** **5:42 – 6:02 PM IST** (~20 minutes)

---

## 1. Deliverables & Exact Files

| File / Path | Purpose |
| :--- | :--- |
| `engine/providers/types.ts` | Normalized `VideoProviderAdapter` (`estimateCost`, `generateClip`, `uploadAnchorFrame?`, `capabilities`). |
| `engine/providers/media-upload.ts` | `uploadAnchorFrame()` helper for `i2v_last_frame` chaining:<br>• **WaveSpeedAI:** `POST https://api.wavespeed.ai/api/v3/media/uploads` → `PUT` PNG binary to signed URL → return `data.download_url` (or `data:image/png;base64,...` fallback) for I2V payload `image` (`alibaba/wan-3.0/image-to-video`).<br>• **Kie.ai:** `POST https://kieai.redpandaai.co/api/file-base64-upload` → return `data.downloadUrl` for `image_url`. |
| `engine/providers/wavespeed.ts` | WaveSpeedAI v3 REST adapter (`POST https://api.wavespeed.ai/api/v3/{model_id}` → `GET https://api.wavespeed.ai/api/v3/predictions/{id}/result`). Logs prediction `id` immediately; **never** auto-retries timed-out `POST` submissions. |
| `engine/providers/kie.ts` | Kie.ai v1 REST adapter (`POST https://api.kie.ai/api/v1/jobs/createTask` → `GET https://api.kie.ai/api/v1/jobs/recordInfo?taskId=...`). Validates inner `payload.code === 200` and downloads `.mp4` locally immediately. |
| `engine/providers/hyperframes.ts` | `$0` local Code-to-Video adapter invoking `npx hyperframes render` with `ffmpeg-static`/`ffprobe-static` injected into `PATH`, plus automatic FFmpeg filter fallback if headless Chrome fails. |
| `engine/providers/hitl.ts` | Human-in-the-loop bridge: compiles brand-locked prompt + anchor frame reference, marks shot `awaiting_hitl`, and ingests user-supplied `.mp4` clips. |
| `engine/media/ffmpeg.ts` | Bundled `ffmpeg-static`/`ffprobe-static` wrapper: `probeVideo` (L1 container, resolution, aspect, duration), `detectBlackFrames`, `extractKeyframes` (`start.png`, `mid.png`, `end.png`, `last_frame.png`), `synthesizeAmbientBed` (`lavfi` harmonic audio synthesis), `mixAudioAndVideo`, `concatClips`. |
| `engine/media/audio.ts` | Synthesizes & resolves original royalty-free `shared/audio/pulse-bed.mp3` via `ffmpeg-static` `lavfi` synthesis (offline, zero copyright/scraping risk) + FFmpeg fade/mix. |
| `engine/media/composer.ts` | Hybrid scene & final cut assembler (`HyperFrames` `<video class="clip">` + `tokens.css` overlays/kinetic captions OR FFmpeg filter-graph fallback + audio mix → `artifacts/final/cut.mp4`). |
| `engine/core/critic.ts` | L4 4-lens rubric scorer (*Brief Fidelity 30%*, *Brand Consistency 30%*, *Cross-Shot Continuity 20%*, *Artifacts & Safe Zones 20%*), Stagnation Brake (`v2 <= v1`), `sealShot`, `refineShot` (P0 uses Agent/Subagent disjoint inspection; `--vision-api gemini` deferred to P1). |
| `engine/core/library.ts` | Project-First → Quality-Gated Promotion (`promoteOverlayToShared` checking CSS variable usage `--brand-*` & zero hardcoded hex colors before moving to `shared/templates/`). |
| `engine/cli.ts` (Extended) | Add `fg generate`, `fg inspect`, `fg seal`, `fg refine`, `fg assemble`, `fg hitl ingest`, `fg library promote`, `fg audio synth`. |
| `shared/templates/*` | 3 CSS-tokenized HyperFrames starter templates (`intro-card/`, `lower-third/`, `cta-outro/`) + `shared/index.json` + synthesized `shared/audio/pulse-bed.mp3` + `shared/techniques/`. |
| `AGENTS.md`, `CLAUDE.md`, `.agents/skills/framegate/SKILL.md` + `references/*` | Universal steering for Antigravity / Claude Code / Codex / OpenCode implementing **Director → Parallel Makers → Disjoint Checker Swarm → Editor**. |
| `tests/ethics-bias.eval.ts` | Mandatory `RTY-BRIEF.md` bias/harm/counterfactual parity eval suite (imports from `../studio/lib/domain/ethics`). |
| `tests/harness-guardrails.test.ts` | Unit tests for budget brake, stagnation brake, `error ≠ success`, DAG ordering, `tokens.css` generation, and L1/L4 separation. |

---

## 2. Critical Implementation Guardrails

1. **L5 Spend Confirmation (`fg generate`):** Requires `--confirm-spend` (or pre-approved `spendId` in `ledger.json`) before any `wavespeed.ts` or `kie.ts` call. `--dry-run` routes to `$0` local rendering/fixture mode.
2. **L1 Cannot Be Overridden by L4 (`fg seal`):** Refuses to seal if `l1Check.passed === false` regardless of L4 score.
3. **Maker ≠ Checker & Stagnation Brake (`fg refine`):** Requires recorded `critique-vN.json` with explicit `defects[]` and a single-variable `promptDiff` (or `i2v_last_frame` anchor via `uploadAnchorFrame()`). If `attempt[N].score <= attempt[N-1].score`, transitions shot to `stalled`.

---

## 3. Phase 2 Verification & Exit Gate

- [x] `shared/audio/pulse-bed.mp3` synthesized locally via `ffmpeg-static` `lavfi` and verified playable with `ffprobe-static` (24.03s MP3, 44.1kHz, 192kbps).
- [x] `pnpm test` runs `tests/ethics-bias.eval.ts` and `tests/harness-guardrails.test.ts` via `vitest.config.ts` with **100% pass rate** (9/9 tests) and 0 skipped assertions.
- [x] `$0` end-to-end CLI smoke test (`fg brand create` → `fg project init` → `fg generate --dry-run` → `fg inspect` → `fg critique` → `fg refine` → `fg seal` → `fg assemble`) verified `hyperframes` real rendering + `shot-2` refinement + L3 `cut.mp4` (15.5s, 720x1280).
