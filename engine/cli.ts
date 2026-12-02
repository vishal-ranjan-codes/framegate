#!/usr/bin/env node
import "dotenv/config";
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ffmpegStatic from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import { evaluateEthics } from "../studio/lib/domain/ethics.js";
import {
  calculateVideoCac,
  checkBudget,
  requireSpendApproval,
} from "../studio/lib/domain/ledger.js";
import type { ProviderId } from "../studio/lib/domain/schemas.js";
import { createOrUpdateBrand, getBrand, listBrands } from "./core/brand.js";
import { prepareRefinement, recordCritique, sealShot } from "./core/critic.js";
import { getReadyShots } from "./core/dag.js";
import {
  appendRunEvent,
  approveSpendId,
  readLedger,
  recordProjectSpend,
} from "./core/ledger-fs.js";
import { promoteOverlayToShared } from "./core/library.js";
import { getProjectDir } from "./core/paths.js";
import {
  initProject,
  listProjects,
  readProjectShots,
  syncBrandSnapshot,
} from "./core/project.js";
import { generateShot, ingestHitlClip, inspectShotL1 } from "./core/runner.js";
import { ensureSharedMusicBed } from "./media/audio.js";
import { assembleProjectCut } from "./media/composer.js";
import { generateKieSunoMusic, generateKieTts } from "./providers/kie-audio.js";

function parseFlags(argv: string[]): { positionals: string[]; flags: Record<string, string | boolean> } {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positionals.push(token);
    }
  }
  return { positionals, flags };
}

function buildMediaEnv(): NodeJS.ProcessEnv {
  const extraDirs: string[] = [];
  if (typeof ffmpegStatic === "string" && fs.existsSync(ffmpegStatic)) {
    extraDirs.push(path.dirname(ffmpegStatic));
  }
  if (ffprobeStatic?.path && fs.existsSync(ffprobeStatic.path)) {
    extraDirs.push(path.dirname(ffprobeStatic.path));
  }
  const delimiter = process.platform === "win32" ? ";" : ":";
  const currentPath = process.env.Path ?? process.env.PATH ?? "";
  const mergedPath = [...extraDirs, currentPath].filter(Boolean).join(delimiter);
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.Path;
  delete env.PATH;
  env[process.platform === "win32" ? "Path" : "PATH"] = mergedPath;
  if (typeof ffmpegStatic === "string" && fs.existsSync(ffmpegStatic)) {
    env.FFMPEG_PATH = ffmpegStatic;
  }
  if (ffprobeStatic?.path && fs.existsSync(ffprobeStatic.path)) {
    env.FFPROBE_PATH = ffprobeStatic.path;
  }
  return env;
}

function cmdDoctor(runHyperframes: boolean) {
  const ffmpegPath = typeof ffmpegStatic === "string" ? ffmpegStatic : null;
  const ffprobePath = ffprobeStatic?.path ?? null;
  const report = {
    node: process.version,
    platform: process.platform,
    ffmpegStatic: { path: ffmpegPath, exists: Boolean(ffmpegPath && fs.existsSync(ffmpegPath)) },
    ffprobeStatic: { path: ffprobePath, exists: Boolean(ffprobePath && fs.existsSync(ffprobePath)) },
  };
  console.log(JSON.stringify(report, null, 2));

  if (runHyperframes) {
    const res = spawnSync("npx", ["--yes", "hyperframes", "doctor"], {
      stdio: "inherit",
      shell: process.platform === "win32",
      env: buildMediaEnv(),
    });
    if (res.status !== 0) {
      process.exitCode = res.status ?? 1;
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const [group, sub, ...rest] = args;

  if (!group || group === "--help" || group === "-h") {
    console.log(`FrameGate CLI (fg)
Usage:
  pnpm fg doctor [--hyperframes]
  pnpm fg ethics check --text "<prompt or brief>"
  pnpm fg audio synth
  pnpm fg brand list | show <id> | create --id <slug> --name "<name>" --tagline "<tagline>"
  pnpm fg project list | sync-brand <projectId> | init --id <slug> --title "<title>" --brand <brandId> --brief "<brief>"
  pnpm fg approve <projectId> <spendId>
  pnpm fg generate <projectId> <shotId> [--dry-run] [--confirm-spend] [--provider wavespeed|kie|hyperframes|hitl]
  pnpm fg inspect <projectId> <shotId>
  pnpm fg critique <projectId> <shotId> --brief <0-30> --brand <0-30> --continuity <0-20> --artifacts <0-20> [--defects "a|b"] [--diff "..."] [--mode subagent|manual]
  pnpm fg seal <projectId> <shotId>
  pnpm fg refine <projectId> <shotId> --prompt "..." --diff "..." --defects "a|b"
  pnpm fg hitl ingest <projectId> <shotId> --file <path.mp4>
  pnpm fg assemble <projectId>
  pnpm fg library promote <projectId> --overlay <relPath> --id <templateId> --title "<title>"
  pnpm fg status <projectId>`);
    return;
  }

  if (group === "doctor") {
    const { flags } = parseFlags(args.slice(1));
    cmdDoctor(Boolean(flags.hyperframes));
    return;
  }

  if (group === "ethics" && sub === "check") {
    const { flags } = parseFlags(rest);
    const text = typeof flags.text === "string" ? flags.text : "";
    const verdict = evaluateEthics(text);
    console.log(JSON.stringify(verdict, null, 2));
    if (verdict.blocked) process.exitCode = 1;
    return;
  }

  if (group === "audio") {
    if (sub === "synth") {
      const bedPath = ensureSharedMusicBed();
      console.log(JSON.stringify({ synthesized: true, path: bedPath }, null, 2));
      return;
    }
    if (sub === "suno") {
      const projectId = rest[0];
      if (!projectId) throw new Error("Usage: fg audio suno <projectId> [--style \"...\"] [--prompt \"...\"] [--confirm-spend] [--dry-run]");
      const { flags } = parseFlags(rest.slice(1));
      const dryRun = Boolean(flags["dry-run"]);
      const confirmSpend = Boolean(flags["confirm-spend"]);
      const prompt = String(flags.prompt ?? "Energetic sleek electronic background music for a modern tech product launch");
      const style = String(flags.style ?? "Modern Electronic, Deep Bass, Crisp Percussion");
      const ethics = evaluateEthics(`${prompt} ${style}`);
      if (ethics.blocked) throw new Error(`Ethics guardrail blocked audio prompt: ${ethics.reasons.join("; ")}`);

      const ledger = readLedger(projectId);
      const est = dryRun ? 0 : 0.06;
      const approval = requireSpendApproval(ledger, "audio-suno", est, confirmSpend);
      if (!approval.approved) throw new Error(approval.reason);
      const budget = checkBudget(ledger, est);
      if (!budget.ok) throw new Error(budget.reason);

      const outPath = path.join(getProjectDir(projectId), "artifacts", "audio", "suno-bed.mp3");
      const res = await generateKieSunoMusic({
        prompt,
        style,
        title: `${projectId} Soundtrack`,
        outPath,
        instrumental: true,
        dryRun,
      });
      recordProjectSpend(projectId, {
        id: "audio-suno",
        timestamp: new Date().toISOString(),
        shotId: "audio-suno",
        version: 1,
        provider: "kie",
        modelId: "ai-music-api/generate",
        costUsd: res.costUsd,
        dryRun,
      });
      appendRunEvent(projectId, {
        timestamp: new Date().toISOString(),
        projectId,
        actor: "editor",
        action: "generate_suno_music",
        status: "ok",
        costUsd: res.costUsd,
        details: { audioPath: res.audioPath, taskId: res.taskId },
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (sub === "tts") {
      const projectId = rest[0];
      const { flags } = parseFlags(rest.slice(1));
      const text = String(flags.text ?? "");
      if (!projectId || !text) throw new Error("Usage: fg audio tts <projectId> --text \"...\" [--voice Rachel] [--confirm-spend] [--dry-run]");
      const ethics = evaluateEthics(text);
      if (ethics.blocked) throw new Error(`Ethics guardrail blocked TTS script: ${ethics.reasons.join("; ")}`);
      const dryRun = Boolean(flags["dry-run"]);
      const confirmSpend = Boolean(flags["confirm-spend"]);
      const ledger = readLedger(projectId);
      const est = dryRun ? 0 : Number(((text.length / 1000) * 0.028).toFixed(4));
      const approval = requireSpendApproval(ledger, "audio-tts", est, confirmSpend);
      if (!approval.approved) throw new Error(approval.reason);
      const budget = checkBudget(ledger, est);
      if (!budget.ok) throw new Error(budget.reason);

      const outPath = path.join(getProjectDir(projectId), "artifacts", "audio", "narration.mp3");
      const res = await generateKieTts({
        text,
        voice: typeof flags.voice === "string" ? flags.voice : "Rachel",
        outPath,
        dryRun,
      });
      recordProjectSpend(projectId, {
        id: "audio-tts",
        timestamp: new Date().toISOString(),
        shotId: "audio-tts",
        version: 1,
        provider: "kie",
        modelId: "elevenlabs/text-to-speech-v4-turbo",
        costUsd: res.costUsd,
        dryRun,
      });
      appendRunEvent(projectId, {
        timestamp: new Date().toISOString(),
        projectId,
        actor: "editor",
        action: "generate_tts",
        status: "ok",
        costUsd: res.costUsd,
        details: { audioPath: res.audioPath, taskId: res.taskId },
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }
  }

  if (group === "brand") {
    if (sub === "list") {
      console.log(JSON.stringify(listBrands(), null, 2));
      return;
    }
    if (sub === "show") {
      const id = rest[0];
      if (!id) throw new Error("Missing brandId");
      console.log(JSON.stringify(getBrand(id), null, 2));
      return;
    }
    if (sub === "create") {
      const { flags } = parseFlags(rest);
      const id = String(flags.id ?? "");
      const name = String(flags.name ?? id);
      const tagline = String(flags.tagline ?? `${name} — Built with FrameGate`);
      if (!id) throw new Error("Missing --id <slug>");
      const result = createOrUpdateBrand({
        id,
        name,
        tagline,
        palette: {
          primary: String(flags.primary ?? "#00E5FF"),
          secondary: String(flags.secondary ?? "#1E293B"),
          bg: String(flags.bg ?? "#090D16"),
          surface: String(flags.surface ?? "#111827"),
          text: String(flags.textColor ?? "#F8FAFC"),
          accent: String(flags.accent ?? flags.primary ?? "#00E5FF"),
        },
        fonts: {
          display: String(flags.displayFont ?? "'Space Grotesk', sans-serif"),
          body: String(flags.bodyFont ?? "'Inter', sans-serif"),
        },
        visualRules: typeof flags.visualRules === "string"
          ? flags.visualRules.split("|").map((s) => s.trim()).filter(Boolean)
          : ["High-contrast editorial lighting"],
        negativeRules: typeof flags.negativeRules === "string"
          ? flags.negativeRules.split("|").map((s) => s.trim()).filter(Boolean)
          : ["No washed-out daylight", "No distorted text"],
        logoPath: "logo.svg",
      });
      console.log(JSON.stringify(result, null, 2));
      return;
    }
  }

  if (group === "project") {
    if (sub === "list") {
      console.log(JSON.stringify(listProjects(), null, 2));
      return;
    }
    if (sub === "init") {
      const { flags } = parseFlags(rest);
      const id = String(flags.id ?? "");
      const title = String(flags.title ?? id);
      const brandId = String(flags.brand ?? "");
      const brief = String(flags.brief ?? "");
      if (!id || !brandId || !brief) {
        throw new Error("Required flags: --id <slug> --brand <brandId> --brief \"...\"");
      }
      const aspectRatio = flags.aspect === "16:9" ? "16:9" : "9:16";
      const maxBudgetUsd = typeof flags.budget === "string" ? Number(flags.budget) : 1.5;
      const defaultProvider =
        typeof flags.provider === "string" ? (flags.provider as ProviderId) : "kie";
      const musicBackend =
        flags.music === "suno" || flags.music === "none" ? flags.music : "shared_bed";
      const preset = flags.preset === "saas-30s" ? "saas-30s" : "default";
      console.log(
        JSON.stringify(
          initProject({
            id,
            title,
            brandId,
            brief,
            aspectRatio,
            maxBudgetUsd,
            defaultProvider,
            musicBackend,
            preset,
          }),
          null,
          2,
        ),
      );
      return;
    }
    if (sub === "sync-brand") {
      const projectId = rest[0];
      if (!projectId) throw new Error("Missing projectId");
      console.log(JSON.stringify(syncBrandSnapshot(projectId), null, 2));
      return;
    }
  }

  if (group === "approve") {
    const projectId = sub;
    const spendId = rest[0];
    if (!projectId || !spendId) throw new Error("Usage: fg approve <projectId> <spendId>");
    console.log(JSON.stringify(approveSpendId(projectId, spendId), null, 2));
    return;
  }

  if (group === "generate") {
    const projectId = sub;
    const shotId = rest[0];
    if (!projectId || !shotId) throw new Error("Usage: fg generate <projectId> <shotId>");
    const { flags } = parseFlags(rest.slice(1));
    const providerOverride =
      typeof flags.provider === "string" ? (flags.provider as ProviderId) : undefined;
    const result = await generateShot(projectId, shotId, {
      providerOverride,
      dryRun: Boolean(flags["dry-run"]),
      confirmSpend: Boolean(flags["confirm-spend"]),
    });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (group === "inspect") {
    const projectId = sub;
    const shotId = rest[0];
    if (!projectId || !shotId) throw new Error("Usage: fg inspect <projectId> <shotId>");
    const res = inspectShotL1(projectId, shotId);
    console.log(JSON.stringify(res, null, 2));
    if (!res.l1Check.passed) process.exitCode = 1;
    return;
  }

  if (group === "critique") {
    const projectId = sub;
    const shotId = rest[0];
    if (!projectId || !shotId) throw new Error("Usage: fg critique <projectId> <shotId> ...");
    const { flags } = parseFlags(rest.slice(1));
    const defects =
      typeof flags.defects === "string"
        ? flags.defects.split("|").map((s) => s.trim()).filter(Boolean)
        : [];
    const res = recordCritique(projectId, shotId, {
      checkerMode: flags.mode === "manual" ? "manual" : "subagent",
      briefFidelity: Number(flags.brief ?? 0),
      brandConsistency: Number(flags.brand ?? 0),
      continuity: Number(flags.continuity ?? 0),
      artifactsSafeZones: Number(flags.artifacts ?? 0),
      defects,
      promptDiff: typeof flags.diff === "string" ? flags.diff : undefined,
      reasoning: typeof flags.reasoning === "string" ? flags.reasoning : undefined,
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (group === "seal") {
    const projectId = sub;
    const shotId = rest[0];
    if (!projectId || !shotId) throw new Error("Usage: fg seal <projectId> <shotId>");
    console.log(JSON.stringify(sealShot(projectId, shotId), null, 2));
    return;
  }

  if (group === "refine") {
    const projectId = sub;
    const shotId = rest[0];
    if (!projectId || !shotId) throw new Error("Usage: fg refine <projectId> <shotId>");
    const { flags } = parseFlags(rest.slice(1));
    const defects =
      typeof flags.defects === "string"
        ? flags.defects.split("|").map((s) => s.trim()).filter(Boolean)
        : [];
    const res = prepareRefinement(projectId, shotId, {
      nextPrompt: String(flags.prompt ?? ""),
      promptDiff: String(flags.diff ?? ""),
      defects,
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (group === "hitl" && sub === "ingest") {
    const projectId = rest[0];
    const shotId = rest[1];
    const { flags } = parseFlags(rest.slice(2));
    const file = String(flags.file ?? "");
    if (!projectId || !shotId || !file) {
      throw new Error("Usage: fg hitl ingest <projectId> <shotId> --file <path.mp4>");
    }
    console.log(JSON.stringify(ingestHitlClip(projectId, shotId, file), null, 2));
    return;
  }

  if (group === "assemble") {
    const projectId = sub;
    if (!projectId) throw new Error("Usage: fg assemble <projectId>");
    console.log(JSON.stringify(assembleProjectCut(projectId), null, 2));
    return;
  }

  if (group === "library" && sub === "promote") {
    const projectId = rest[0];
    const { flags } = parseFlags(rest.slice(1));
    const overlay = String(flags.overlay ?? "");
    const id = String(flags.id ?? "");
    const title = String(flags.title ?? id);
    if (!projectId || !overlay || !id) {
      throw new Error("Usage: fg library promote <projectId> --overlay <relPath> --id <templateId> --title \"<title>\"");
    }
    console.log(JSON.stringify(promoteOverlayToShared(projectId, overlay, id, title), null, 2));
    return;
  }

  if (group === "status") {
    const projectId = sub;
    if (!projectId) throw new Error("Missing projectId");
    const shots = readProjectShots(projectId);
    const ledger = readLedger(projectId);
    const ready = getReadyShots(shots).map((s) => s.id);
    const cac = calculateVideoCac(ledger, shots);
    console.log(JSON.stringify({ projectId, cac, readyShotIds: ready, shots }, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${args.join(" ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
