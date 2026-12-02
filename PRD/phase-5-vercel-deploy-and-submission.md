# Phase 5 — Final Submission, `README.md` & Demo Video

> **Goal:** Finalize `README.md` (with the public GitHub repo serving as the live link per organizer confirmation, 1-command local run `pnpm install && pnpm dev`, demo video link, `roadtoycmu`, and Bias Eval documentation), record & upload a **1–2 minute end-to-end demo video**, push to GitHub, and verify all links in an incognito browser before **7:15 PM IST**.  
> **Depends On:** Phase 4 (and optional Phase 6)  
> **Target Window:** **Before 7:15 PM IST**

---

## 1. Local Verification & GitHub Showcase

1. Ensure `pnpm typecheck`, `pnpm test` (`tests/ethics-bias.eval.ts` + `tests/harness-guardrails.test.ts`), and `pnpm --filter studio build` all pass with zero errors.
2. Ensure `studio/public/showcase/` is synced (`pnpm showcase:sync`) and `projects/hydropulse-launch/artifacts/final/cut.mp4` + `projects/pulseledger-launch/artifacts/final/cut.mp4` are committed cleanly (with `.env` strictly gitignored).

---

## 2. 1–2 Minute Demo Video Checklist

1. **0:00 – 0:25 (Problem + Multi-Brand Studio):** Show `/brands` — toggle **`HydroPulse`** and **`PulseLedger`** to show instant `tokens.css` template re-skinning.
2. **0:25 – 0:55 (Harness Engine in Action):** Show `AGENTS.md`/`SKILL.md` + `fg` CLI + `/projects/hydropulse-launch` (`bible.json`, Shot DAG, `$1.50` budget brake, and live **Ethics & Spend Gate**).
3. **0:55 – 1:25 (Verify → Refine → Seal):** Show `/projects/hydropulse-launch/shots/shot-1` (and `shot-2`) **v1 vs v2** keyframes, L1 `ffprobe` + L4 4-Lens score uplift (`75 → 92`), surgical prompt diff, and unchanged sealed shots saving credits.
4. **1:25 – 1:50 (Final Edited Cut + Cost Telemetry):** Play `cut.mp4` on `/cut` and highlight total spend vs. credits saved.
5. Upload to Google Drive and set sharing strictly to **"Anyone with the link: Viewer"**.

---

## 3. Final `README.md` & Pre-7:15 PM Audit (`RTY-BRIEF.md`)

Ensure `README.md` includes **every** required item cleanly at the top:
- **Live Repo Link** (`https://github.com/vishal-ranjan-codes/framegate`) & **Demo Video Link** (Google Drive public Viewer link) at the very top
- **One-line summary** of FrameGate + **Track (`03 · Video generation`)**
- The exact keyword **`roadtoycmu`**
- **How the Harness Works:** Tools (`fg` CLI, Kie.ai, WaveSpeedAI, HyperFrames, `ffmpeg-static`), Memory (`brands/*/tokens.css`, `bible.json`, `shots.json`), Loop (Director–Maker–Disjoint Checker–Editor + L1–L5 Verification Ladder), and Guardrails (`ethics.ts`, `ledger.ts`, Stagnation Brake, L5 Spend Gate)
- **How to Run Locally in 1 Command:** `pnpm install && pnpm dev` (plus `pnpm test`)
- **How We Checked for Bias & Ethics:** Document `tests/ethics-bias.eval.ts` (7 protected traits + counterfactual parity + harm/impersonation checks) and exact test pass count
- **Open-Source Libraries, APIs & Models Used**
- **Team Members:** Vishal Ranjan

### Final Disqualification Verification (Before 7:15 PM IST)
- [ ] `RTY-BRIEF.md` untouched in root; first commit `38cdab3` preserved intact (never squashed/amended).
- [ ] `git status` clean; zero API keys or `.env` files committed.
- [ ] `git push origin main` succeeded.
- [ ] Public GitHub Repo Link and Google Drive Demo Video Link open cleanly in an **incognito / logged-out browser**.
- [ ] Registration confirmed at `https://rty-register-2.vercel.app`.
