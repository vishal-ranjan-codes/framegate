# Phase 6 — HyperFrames GSAP Motion Graphics & True Hybrid Video Compositing

> **Goal:** Upgrade FrameGate from static HTML motion cards and basic FFmpeg `drawbox` overlays to **true animated GSAP motion graphics + `<video class="clip">` hybrid compositing** capable of producing 30-second SaaS/product launch videos (inspired by *Slack: Your Agentic Work OS*, `vGztYJEKCnY`).  
> **Depends On:** Phase 2 (`hyperframes.ts`, `composer.ts`, `ffmpeg.ts`, `shared/templates/`)  
> **Estimated Window:** ~10–12 minutes (can execute immediately after Phase 4 before recording the demo video, or right after Phase 5 submission before **7:15 PM IST**)

---

## 1. Why Motion Graphics Looked Static (Root Cause)

1. `hyperframes` (`v0.10.9`) is already installed and rendering `.mp4`s (`hyperframes:intro-card`, `hyperframes:cta-outro`), **but** our starter templates in `shared/templates/` only contained static CSS—no `gsap.timeline({ paused: true })` registered on `window.__timelines[compositionId]`.
2. `engine/media/composer.ts` currently routes `hybrid_overlay` shots through FFmpeg's static `renderLowerThirdOverlayMp4()` (`drawbox` + `drawtext`) instead of compositing `<video class="clip">` beneath an animated HyperFrames HTML/GSAP overlay.

---

## 2. Deliverables & Exact Upgrades

### A. Upgrade Existing `shared/templates/` with Seekable GSAP Timelines
*(Uses HyperFrames' vendored `gsap@3.15.0` and `tokens.css` variables — zero hardcoded hexes!)*
1. **`shared/templates/intro-card/index.html`:**
   - Staggered entrance (`opacity`, `y`, `scale`, `filter: blur`) for pill badge, headline, expanding accent `.bar` (`scaleX`), and subtitle via `gsap.timeline({ paused: true })` registered on `window.__timelines["intro-card"]`.
2. **`shared/templates/lower-third/index.html`:**
   - Supports **both** standalone preview and hybrid `<video class="clip" src="./clip.mp4" data-start="0" data-duration="..." muted>` background playback (`z-index: 0`) with a sliding glassmorphic callout card (`z-index: 2`) animated in at `0.35s` and out at `duration - 0.35s`.
3. **`shared/templates/cta-outro/index.html`:**
   - Animated brand title reveal + spring/scale CTA button pulse (`window.__timelines["cta-outro"]`).

### B. Add 3 New SaaS / Agentic Hybrid Motion Components (`shared/templates/`)
| Template ID | Purpose in a 30s Hybrid Video | Key Animated Elements (`var(--brand-*)`) |
| :--- | :--- | :--- |
| **`kinetic-hook`** | High-energy 3–4s opening hook | Word-by-word kinetic typography slam + animated `--brand-primary` underline sweep |
| **`ui-callout-card`** | Hybrid overlay *on top of* AI B-roll (`<video class="clip">`) | Floating SaaS/agentic workflow card (`Prompt → Tool → Verified`) sliding in over footage |
| **`metric-callout`** | Split-screen or floating proof card | Animated KPI stat counter + progress bar fill + brand pill |

### C. Upgrade `engine/media/composer.ts` & `engine/media/ffmpeg.ts`
1. **True Hybrid Compositing in `composer.ts`:**
   - For `shot.kind === "hybrid_overlay"`, copy the sealed raw AI clip into `projects/<id>/overlays/<shotId>-hybrid/clip.mp4`, render `<video class="clip" src="./clip.mp4" ...>` + the chosen animated overlay (`lower-third`, `ui-callout-card`, or `metric-callout`) through `renderHyperframesComposition()`, and keep `renderLowerThirdOverlayMp4()` as the automatic fallback if HyperFrames fails.
2. **Smooth Scene Transitions (`xfade`) in `ffmpeg.ts`:**
   - Add optional short `0.25s` `xfade` transitions (`fade` / `slideleft`) in `concatAndMixCut()` (with clean `concat` fallback when clips are `< 1.5s`), plus optional `fg audio tts` narration ducked over `fg audio suno` music.
3. **30-Second Hybrid Demo Blueprint (`--preset saas-30s` or project brief):**
   - `shot-0` (`3s`): `kinetic-hook` (HyperFrames `$0`)
   - `shot-1` (`5s`): Hero AI scene (`Kie.ai` `veo-3-1`)
   - `shot-2` (`6s`): Hybrid AI + `ui-callout-card` (`Kie.ai` I2V + HyperFrames `<video class="clip">`)
   - `shot-3` (`6s`): Hybrid AI + `metric-callout` (`Kie.ai` + HyperFrames `<video class="clip">`)
   - `shot-4` (`6s`): Hybrid AI + `lower-third` (`Kie.ai` + HyperFrames `<video class="clip">`)
   - `shot-5` (`4s`): `cta-outro` (HyperFrames `$0`)
   - Audio: `fg audio suno` + `fg audio tts` (auto-ducked) → Total **`30s`**!

---

## 3. Phase 6 Verification & Exit Gate

- [ ] `pnpm typecheck` and `pnpm test` pass (`0` errors, and `checkTemplateTokenCompliance()` passes on all 6 `shared/templates/*` files—zero hardcoded hexes).
- [ ] `fg generate` on `intro-card` / `kinetic-hook` produces distinct `start.png` vs `mid.png` frames (verified visually—no longer static!).
- [ ] `fg assemble` on a `hybrid_overlay` shot renders animated HTML/GSAP overlay over `<video class="clip">` via HyperFrames (`l3Check.passed === true`).
