# Phase 4 — Demo Brand Kits, Live End-to-End Run & Showcase Sync

> **Goal:** Seed both showcase Brand Kits (**`HydroPulse`** + **`PulseLedger`**), execute a real end-to-end **FrameGate** harness run on `hydropulse-launch` focusing cleanly on **`shot-2`** (capturing an authentic naive 1-line `v1` prompt rejection against `bible.json` → surgical prompt + `i2v_last_frame` refinement → `v2` seal → final branded `cut.mp4`), sync artifacts to `studio/public/showcase/`, and verify the full test suite.  
> **Depends On:** Phase 1, Phase 2, Phase 3, `OQ-A`–`OQ-E [LOCKED]`  
> **Target Window:** **6:20 – 6:40 PM IST** (~20 minutes)

---

## 1. Seeded Brand Kits (`brands/`)

1. **`brands/hydropulse/` (Primary End-to-End Video Demo):**
   - **Identity:** D2C smart hydration bottle (`#090D16` background, `#00E5FF` Electric Cyan primary, `#F8FAFC` text).
   - **Visual Rules:** *"Dark moody gym interior, matte-black bottle with glowing cyan LED hydration ring, high-contrast rim lighting."*
   - **Negative Rules:** *"Never bright daylight, never clear/transparent plastic bottle, never cluttered pastel backgrounds."*
2. **`brands/pulseledger/` (Secondary Multi-Brand + Hybrid SaaS Demo):**
   - **Identity:** YC-style AI finance copilot (`#0B1020` background, `#10B981` Emerald primary, `#F8FAFC` text).
   - **Visual Rules:** *"Clean slate fintech workspace, crisp emerald metric callout cards, calm editorial lighting."*
   - **Negative Rules:** *"Never messy paper-covered desks, never neon pink/cyan cyberpunk."*

---

## 2. Live End-to-End Harness Run (`projects/hydropulse-launch/`)

1. **Brief & Shot Plan (`4` scenes, `~15–18s` total):**
   - `shot-0` (`motion_graphic`, `hyperframes`): Branded Intro Card (`"HYDRATE SMARTER"`, `2.5s`, `$0.00`).
   - `shot-1` (`generative_ai`, `kie`): Athlete gripping matte-black HydroPulse bottle with glowing cyan LED ring in dark gym (`veo-3-1` `veo3_lite`, `$0.15`).
   - `shot-2` (`hybrid_overlay`, `kie` + `hyperframes`, `dependsOn: ["shot-1"]`, `continuityMode: "i2v_last_frame"`):
     - **v1 (Naive 1-Line Prompt):** Deliberately start with an under-specified 1-line prompt (e.g., `"person drinking water from a bottle"` without brand lighting/color/anchor constraints) so the **Disjoint L4 Checker** genuinely rejects `v1` against `bible.json` (brand violation / continuity mismatch).
     - **v2 (Surgical Refinement + I2V Anchor):** Run `fg refine` applying the surgical prompt diff + uploading `shot-1`'s `last_frame.png` via `uploadAnchorFrame("kie", ...)` → regenerate `v2.mp4` → re-inspect → **`fg seal`**!
   - `shot-3` (`motion_graphic`, `hyperframes`): Branded End CTA Card (`"HydroPulse — Pre-Order Now"`, `3s`, `$0.00`).
2. **Real Loop Execution (With Explicit L5 Human Spend Approval):**
   - Run `fg ethics check` + `fg project init`.
   - Execute `fg generate` with `--confirm-spend` (budget cap `$1.50` in `ledger.json`).
   - Generate original Kie.ai Suno soundtrack (`fg audio suno hydropulse-launch --confirm-spend`, `$0.06`) and run `fg assemble hydropulse-launch` → produce `artifacts/final/cut.mp4` with Suno music & HyperFrames overlays.
3. **Seed `projects/pulseledger-launch/` Preview Project:**
   - Pre-populate `PulseLedger` project brief, `bible.json`, `brand-snapshot/`, and rendered HyperFrames cards (`$0.00`) for live Brand Kit switching.

---

## 3. Showcase Sync & Verification Gate

- [ ] Run `pnpm showcase:sync` to copy `brands/`, `shared/templates/`, `projects/hydropulse-launch/` (JSONs, PNG frames, `v1.mp4`, `v2.mp4`, `cut.mp4`), and `projects/pulseledger-launch/` into `studio/public/showcase/`.
- [ ] Verify `hydropulse-launch/artifacts/final/cut.mp4` plays cleanly via `ffprobe-static` (video + audio streams, expected duration).
- [ ] Run `pnpm test` (`tests/ethics-bias.eval.ts` + `tests/harness-guardrails.test.ts`) and `pnpm --filter studio build` — all green.
