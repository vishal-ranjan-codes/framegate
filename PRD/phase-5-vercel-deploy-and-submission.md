# Phase 5 — Vercel Live Deployment, Demo Video & Final Submission

> **Goal:** Ship a verified public **Vercel** live URL (`Root Directory: studio`), record & upload a **1–2 minute end-to-end demo video**, finalize `README.md` with all `RTY-BRIEF.md` required sections, push to GitHub, and verify every link in a logged-out/incognito browser before **7:00 PM IST**.  
> **Depends On:** Phase 4, `OQ-E [LOCKED]`, `OQ-F [LOCKED]`  
> **Target Window:** **Before 7:15 PM IST** (~15–20 minutes)

---

## 1. Vercel Deployment (`studio/`)

1. Deploy `studio/` to Vercel (`Root Directory: studio`, `VERCEL=1` automatic).
2. Verify committed `studio/public/showcase/` assets (including `!studio/public/showcase/**/*.mp4`) load cleanly on the deployed URL.
3. Smoke-test all deployed routes on the live URL:
   - `/` (Project Grid)
   - `/brands` (`HydroPulse` ↔ `PulseLedger` sandboxed `<iframe srcDoc>` live CSS-token switcher)
   - `/projects/hydropulse-launch` (Mission Control + interactive Ethics/Bias & Budget Guardrail tester)
   - `/projects/hydropulse-launch/shots/shot-2` (`shot-2` v1-vs-v2 diff, keyframes, L1+L4 scores, Prompt Diff)
   - `/projects/hydropulse-launch/cut` (`cut.mp4` playback + `runs.jsonl` telemetry)
   - `/settings` (Provider Hub & config status)

---

## 2. 1–2 Minute Demo Video Checklist

1. **0:00 – 0:25 (Problem + Multi-Brand Studio):** Show `/brands` — toggle **`HydroPulse`** and **`PulseLedger`** to show instant `tokens.css` template re-skinning.
2. **0:25 – 0:55 (Harness Engine in Action):** Show `AGENTS.md`/`SKILL.md` + `fg` CLI + `/projects/hydropulse-launch` (`bible.json`, Shot DAG, `$1.50` budget brake, and live **Ethics & Spend Gate**).
3. **0:55 – 1:25 (Verify → Refine → Seal on `shot-2`):** Show `/projects/hydropulse-launch/shots/shot-2` **v1 vs v2** keyframes, L1 `ffprobe` + L4 4-Lens score uplift, surgical prompt diff + `i2v_last_frame` anchor, and unchanged sealed shots saving credits.
4. **1:25 – 1:50 (Final Edited Cut + Cost Telemetry):** Play `cut.mp4` on `/cut` and highlight total spend vs. credits saved.
5. Upload to Google Drive and set sharing strictly to **"Anyone with the link: Viewer"**.

---

## 3. Final `README.md` & Pre-7:00 PM Audit (`RTY-BRIEF.md`)

Ensure `README.md` includes **every** required item cleanly at the top:
- **Live Link** (Vercel URL) & **Demo Video Link** (Google Drive public Viewer link) at the very top
- **One-line summary** of FrameGate + **Track (`03 · Video generation`)**
- The exact keyword **`roadtoycmu`**
- **How the Harness Works:** Tools (`fg` CLI, WaveSpeedAI, Kie.ai, HyperFrames, `ffmpeg-static`), Memory (`brands/*/tokens.css`, `bible.json`, `shots.json`), Loop (Director–Maker–Disjoint Checker–Editor + L1–L5 Verification Ladder), and Guardrails (`ethics.ts`, `ledger.ts`, Stagnation Brake, L5 Spend Gate)
- **How to Run Locally in 1 Command:** `pnpm install && pnpm dev` (plus `pnpm test`)
- **How We Checked for Bias & Ethics:** Document `tests/ethics-bias.eval.ts` (7 protected traits + counterfactual parity + harm/impersonation checks) and exact test pass count
- **Open-Source Libraries, APIs & Models Used**
- **Team Members:** Vishal Ranjan

### Final Disqualification Verification (Before 7:00 PM IST)
- [ ] `RTY-BRIEF.md` untouched in root; first commit `38cdab3` preserved intact (never squashed/amended).
- [ ] `git status` clean; zero API keys or `.env` files committed.
- [ ] `git push origin main` succeeded.
- [ ] Both Vercel Live Link and Google Drive Demo Video Link open cleanly in an **incognito / logged-out browser**.
- [ ] Registration confirmed at `https://rty-register-2.vercel.app`.
