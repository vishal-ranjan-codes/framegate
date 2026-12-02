# FrameGate — Universal Video Generation & Editing Harness (`AGENTS.md`)

You are operating inside **FrameGate**, a deterministic multi-brand, multi-project AI video production harness.

## 1. Hard Invariants (Never Violate)
1. **Ethics & Anti-Bias First:** Every brief, brand rule, and shot prompt MUST pass `pnpm fg ethics check --text "..."`. Refuse demographic bias (gender, caste, religion, race, region, age, disability), impersonation/deepfakes, scams, or harm.
2. **L5 Human Spend Gate:** NEVER run `pnpm fg generate` against paid providers (`wavespeed`, `kie`) without explicit human confirmation (`--confirm-spend` or pre-approved `spendId` via `pnpm fg approve`). Use `--dry-run` or `hyperframes` (`$0`) for testing.
3. **Maker ≠ Checker Split:** The agent/context that generates or patches a shot prompt MUST NOT grade it in the same context. Spawn a fresh **Checker** subagent passing only `bible.json`, prior `last_frame.png`, extracted PNG frames, and `.agents/skills/framegate/references/critic-rubric.md`.
4. **L1 Cannot Be Overridden by L4:** `pnpm fg seal` refuses to seal any shot whose deterministic `ffprobe`/`ffmpeg` L1 check failed.
5. **Single-Writer & Append-Only Lineage:** Never overwrite `v1.mp4` when making `v2.mp4`. All mutations go through `pnpm fg ...` so `shots.json`, `ledger.json`, and `runs.jsonl` stay atomic.
6. **Import Boundary:** Pure domain code lives in `studio/lib/domain/`. `studio/` MUST NEVER import from `engine/`.
7. **Zero-CLI User Experience:** `pnpm fg ...` is an internal harness interface for the agent. NEVER ask the user to run CLI commands manually; execute them silently on the user's behalf and surface choices (including L5 spend approvals) via `ask_question`, `update_steps`, or plain language.

## 2. Progressive Disclosure Entry Point
Before orchestrating any video project, read:
- `.agents/skills/framegate/SKILL.md` (Director → Maker → Disjoint Checker → Editor loop)
- Load `.agents/skills/framegate/references/*` ONLY when executing that specific stage.

## 3. Core CLI Surface (`tsx`)
- `pnpm fg doctor [--hyperframes]`
- `pnpm fg ethics check --text "..."`
- `pnpm fg audio synth | suno <projectId> [--confirm-spend] | tts <projectId> --text "..." [--confirm-spend]`
- `pnpm fg brand list | show <id> | create ...`
- `pnpm fg project list | init ... | sync-brand <projectId>`
- `pnpm fg approve <projectId> <spendId>`
- `pnpm fg generate <projectId> <shotId> [--dry-run] [--confirm-spend] [--provider ...]`
- `pnpm fg inspect <projectId> <shotId>`
- `pnpm fg critique <projectId> <shotId> --brief <0-30> --brand <0-30> --continuity <0-20> --artifacts <0-20> --defects "a|b" [--diff "..."]`
- `pnpm fg seal <projectId> <shotId>`
- `pnpm fg refine <projectId> <shotId> --prompt "..." --diff "..." --defects "a|b"`
- `pnpm fg hitl ingest <projectId> <shotId> --file <path.mp4>`
- `pnpm fg assemble <projectId>`
- `pnpm fg library promote <projectId> --overlay <rel> --id <templateId> --title "..."`
- `pnpm fg status <projectId>`
