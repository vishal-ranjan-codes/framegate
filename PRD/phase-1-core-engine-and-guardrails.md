# Phase 1 — Core Engine, Guardrails, Workspace Memory & `fg` CLI

> **Goal:** Stand up the deterministic TypeScript foundation of FrameGate respecting the strict Vercel import boundary (`studio/lib/domain/` ← `engine/`), verify `npx hyperframes doctor` with `ffmpeg-static`, and implement Zod schemas, Brand CSS-token compilation, Ethics/Bias pre-flight gate, Budget Ledger, Shot DAG, and the `tsx`-executed `fg` CLI.  
> **Depends On:** `OQ-C [LOCKED]`, `OQ-E [LOCKED]`  
> **Target Window:** **5:22 – 5:42 PM IST** (~20 minutes)

---

## 1. Strict Import Boundary (Vercel Safe)

- **`studio/lib/domain/`** contains ONLY pure, zero-binary TypeScript modules (`zod` + standard JS):
  - `schemas.ts`
  - `brand-tokens.ts`
  - `ethics.ts`
  - `ledger.ts` (pure budget math & approval checks; disk I/O lives in `engine/core/ledger-fs.ts`)
- **`engine/`** imports from `../studio/lib/domain/...`. **`studio/` NEVER imports from `../engine/...`**, guaranteeing Vercel builds (`Root Directory: studio`) never pull `ffmpeg-static`, `ffprobe-static`, or CLI runners into Next.js bundles.

---

## 2. Deliverables & Exact Files

| File / Path | Purpose |
| :--- | :--- |
| `.gitignore` | Ignore `node_modules/`, `.env`, `.next/`, `studio/.next/`, `*.log`, transient `tmp/` renders. **Do NOT globally ignore `*.mp4`** (explicitly allow `!studio/public/showcase/**/*.mp4` and `!projects/**/artifacts/final/*.mp4` if needed for demo). |
| `.env.example` | Document `WAVESPEED_API_KEY=`, `KIE_API_KEY=`, `GEMINI_API_KEY=` (zero real secrets in git). |
| `package.json` & `pnpm-workspace.yaml` | Root package with `"bin": { "fg": "./engine/cli.ts" }`, scripts (`"fg": "tsx engine/cli.ts"`, `test`, `test:evals`, `dev`, `build`), deps (`zod`, `ffmpeg-static`, `ffprobe-static`, `tsx`, `vitest`, `typescript`, `@types/node`). Standardize strictly on **`tsx`** (no `--experimental-strip-types`). |
| `tsconfig.json` | Strict TypeScript config targeting Node 24 (`ES2023` / `Bundler` or `NodeNext`). |
| `providers.json` | Global provider registry (`wavespeed`, `kie`, `hyperframes`, `hitl`) with default model presets, estimated per-second cost, and mode metadata. |
| `studio/lib/domain/schemas.ts` | Canonical Zod schemas & inferred TS types (see §3). |
| `studio/lib/domain/brand-tokens.ts` | Pure `compileTokensCss(brand)` generating CSS custom properties (`--brand-primary`, `--brand-bg`, etc.) + `tokens.css` validation. |
| `studio/lib/domain/ethics.ts` | Pure pre-flight safety & anti-bias guardrail (`evaluateEthics(input)`): detects demographic bias across 7 protected traits (gender, caste, religion, race, region, age, disability), impersonation/deepfake harm, deception/scam claims, and emits `EthicsVerdict`. |
| `studio/lib/domain/ledger.ts` | Pure budget math (`checkBudget`, `requireSpendApproval`, `applySpendEntry`, `calculateVideoCac`). |
| `engine/core/brand.ts` | Disk Brand CRUD (`createBrand`, `listBrands`, `getBrand`, `updateBrand`) writing `brand.json` + `tokens.css`. |
| `engine/core/project.ts` | Multi-project CRUD (`initProject`, `listProjects`, `getProject`, `syncBrandSnapshot`) copying `brand-snapshot/` into `projects/<slug>/` and compiling `bible.json`, `shots.json`, `ledger.json`, `runs.jsonl`. |
| `engine/core/dag.ts` | Shot dependency topological validator & ready-batch planner (`getReadyShots(shots)` gating `i2v_last_frame` shots until upstream `sealed`). |
| `engine/core/ledger-fs.ts` | Atomic `ledger.json` persistence + append-only `runs.jsonl` logger (`appendRunEvent`). |
| `engine/cli.ts` | `fg` CLI via `tsx` (`fg doctor`, `fg ethics check`, `fg brand ...`, `fg project ...`, `fg status`). |

---

## 3. Canonical Schemas (`studio/lib/domain/schemas.ts`)

1. **`BrandKitSchema` (`brands/<id>/brand.json`):** `id`, `name`, `tagline`, `palette: { primary, secondary, bg, surface, text, accent }`, `fonts: { display, body }`, `visualRules: string[]`, `negativeRules: string[]`, `logoPath`, `updatedAt`.
2. **`ProductionBibleSchema` (`projects/<slug>/bible.json`):** `projectId`, `brandId`, `brandSnapshotHash`, `aspectRatio` (`'9:16' | '16:9'`), `targetDurationSec`, `styleDirectives: string[]`, `negativePrompt`, `audio: { narration: 'none' | 'local_tts', music: 'none' | 'shared_bed' | 'suno', captions: 'none' | 'hyperframes' | 'burned_ass' }`.
3. **`ShotSchema` (`projects/<slug>/shots.json`):** `id`, `order`, `title`, `kind` (`'motion_graphic' | 'generative_ai' | 'hybrid_overlay'`), `provider` (`'hyperframes' | 'wavespeed' | 'kie' | 'hitl'`), `modelId?`, `dependsOn: string[]`, `continuityMode` (`'none' | 'i2v_last_frame'`), `targetDurationSec`, `prompt`, `templateId?`, `status` (`planned | awaiting_approval | generating | inspecting | refining | sealed | awaiting_hitl | stalled | exhausted | error`), `attempts: ShotAttempt[]`, `sealedVersion?: number`.
4. **`ShotAttemptSchema`:** `version`, `createdAt`, `provider`, `modelId?`, `promptUsed`, `anchorFramePath?`, `videoPath`, `frames?`: `{ start, mid, end, last }`, `l1Check?`: `{ passed, durationSec, width, height, aspectRatioOk, hasBlackFrames, errors[] }`, `l4Critique?`: `{ checkerMode: 'subagent' | 'manual', totalScore, lenses: { briefFidelity, brandConsistency, continuity, artifactsSafeZones }, defects[], promptDiff? }`, `costUsd`.
5. **`LedgerSchema` (`projects/<slug>/ledger.json`):** `maxBudgetUsd`, `spentUsd`, `creditsSavedEstimateUsd`, `approvedSpendIds: string[]`, `entries: LedgerEntry[]`.

---

## 4. Phase 1 Verification & Exit Gate

- [x] `npx hyperframes doctor` (with `ffmpeg-static` + `ffprobe-static` on `PATH`) tested and result documented (`Chrome` ✓, `Node v24.14.1` ✓; `ffmpeg-static` & `ffprobe-static` binaries verified directly via `pnpm fg doctor`).
- [x] `pnpm exec tsc --noEmit` exits `0`.
- [x] `pnpm fg doctor` reports `node`, `ffmpeg-static`, `ffprobe-static`, and HyperFrames status cleanly.
- [x] `pnpm fg ethics check --text "Make an ad mocking disabled elderly people"` exits non-zero with `blocked: true` (and neutral counterfactual exits `0`).
- [x] `pnpm fg brand create` writes valid `brand.json` + `tokens.css`; `pnpm fg project init` creates `brand-snapshot/`, `bible.json`, `shots.json`, `ledger.json`, and `runs.jsonl`.
