import fs from "node:fs";
import path from "node:path";
import { hashBrandKit } from "../../studio/lib/domain/brand-tokens.js";
import { evaluateProjectEthics } from "../../studio/lib/domain/ethics.js";
import {
  LedgerSchema,
  ProductionBibleSchema,
  ProjectMetaSchema,
  ShotsFileSchema,
  type BrandKit,
  type ProductionBible,
  type ProjectMeta,
  type Shot,
} from "../../studio/lib/domain/schemas.js";
import { getBrand } from "./brand.js";
import { validateShotDag } from "./dag.js";
import { appendRunEvent } from "./ledger-fs.js";
import {
  ensureDir,
  getBrandDir,
  getProjectDir,
  getProjectsDir,
  getRepoRoot,
  readJson,
  writeJsonAtomic,
} from "./paths.js";

export interface InitProjectInput {
  id: string;
  title: string;
  brandId: string;
  brief: string;
  aspectRatio?: "9:16" | "16:9";
  maxBudgetUsd?: number;
  defaultProvider?: "kie" | "wavespeed" | "hyperframes" | "hitl";
  musicBackend?: "none" | "shared_bed" | "suno";
  preset?: "default" | "saas-30s";
  shots?: Shot[];
}

function copyBrandSnapshot(brand: BrandKit, projectDir: string, root: string): void {
  const srcDir = getBrandDir(brand.id, root);
  const destDir = path.join(projectDir, "brand-snapshot");
  ensureDir(destDir);

  for (const file of ["brand.json", "tokens.css", brand.logoPath]) {
    const srcFile = path.join(srcDir, file);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(destDir, path.basename(file)));
    }
  }
}

export function buildDefaultShotsFromBrief(
  title: string,
  brief: string,
  brand: BrandKit,
  provider: "kie" | "wavespeed" | "hyperframes" | "hitl" = "kie",
): Shot[] {
  return [
    {
      id: "shot-0",
      order: 0,
      title: "Branded Intro Card",
      kind: "motion_graphic",
      provider: "hyperframes",
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 2.5,
      prompt: `${brand.name} intro card: ${brand.tagline}`,
      overlayText: brand.tagline,
      templateId: "intro-card",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-1",
      order: 1,
      title: "Hero Scene",
      kind: "generative_ai",
      provider,
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 4,
      prompt: `${title}: ${brief}. Visual rules: ${brand.visualRules.join("; ")}.`,
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-2",
      order: 2,
      title: "Continuity Product Close-up + Callout",
      kind: "hybrid_overlay",
      provider,
      dependsOn: ["shot-1"],
      continuityMode: "i2v_last_frame",
      targetDurationSec: 4,
      prompt: `Continue seamlessly from previous shot. ${brief}. Maintain ${brand.name} lighting and palette (${brand.palette.primary} on ${brand.palette.bg}).`,
      overlayText: brand.tagline,
      templateId: "lower-third",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-3",
      order: 3,
      title: "Branded End CTA",
      kind: "motion_graphic",
      provider: "hyperframes",
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 3,
      prompt: `${brand.name} closing call-to-action card`,
      overlayText: `${brand.name} — Learn More`,
      templateId: "cta-outro",
      status: "planned",
      attempts: [],
    },
  ];
}

export function buildSaas30sShotsFromBrief(
  title: string,
  brief: string,
  brand: BrandKit,
  provider: "kie" | "wavespeed" | "hyperframes" | "hitl" = "kie",
): Shot[] {
  const brandStyle = `${brand.visualRules.join("; ")}. Palette: ${brand.palette.primary} on ${brand.palette.bg}`;
  return [
    {
      id: "shot-0",
      order: 0,
      title: "Kinetic Typography Hook",
      kind: "motion_graphic",
      provider: "hyperframes",
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 3,
      prompt: `${brand.name} kinetic hook: ${brand.tagline}`,
      overlayText: brand.tagline,
      templateId: "kinetic-hook",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-1",
      order: 1,
      title: "Hero Product Scene",
      kind: "generative_ai",
      provider,
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 5,
      prompt: `${title}: ${brief}. ${brandStyle}.`,
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-2",
      order: 2,
      title: "Agentic UI Callout + B-Roll",
      kind: "hybrid_overlay",
      provider,
      dependsOn: ["shot-1"],
      continuityMode: "i2v_last_frame",
      targetDurationSec: 6,
      prompt: `Seamless continuation from previous shot. ${brief}. ${brandStyle}. Keep lower third clear for UI card.`,
      overlayText: "Prompt → Tool → Verified",
      templateId: "ui-callout-card",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-3",
      order: 3,
      title: "KPI Proof Metric + B-Roll",
      kind: "hybrid_overlay",
      provider,
      dependsOn: ["shot-2"],
      continuityMode: "i2v_last_frame",
      targetDurationSec: 6,
      prompt: `Seamless continuation showing measurable impact. ${brief}. ${brandStyle}.`,
      overlayText: "Verified Brand Quality Score",
      templateId: "metric-callout",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-4",
      order: 4,
      title: "Feature Lower-Third + B-Roll",
      kind: "hybrid_overlay",
      provider,
      dependsOn: ["shot-3"],
      continuityMode: "i2v_last_frame",
      targetDurationSec: 6,
      prompt: `Seamless continuation closing feature highlight. ${brief}. ${brandStyle}.`,
      overlayText: `${brand.name} · ${title}`,
      templateId: "lower-third",
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-5",
      order: 5,
      title: "Branded End CTA",
      kind: "motion_graphic",
      provider: "hyperframes",
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 4,
      prompt: `${brand.name} closing call-to-action card`,
      overlayText: `${brand.name} — Get Started`,
      templateId: "cta-outro",
      status: "planned",
      attempts: [],
    },
  ];
}

export function initProject(
  input: InitProjectInput,
  root = getRepoRoot(),
): { meta: ProjectMeta; bible: ProductionBible; shots: Shot[] } {
  const brand = getBrand(input.brandId, root);
  const ethics = evaluateProjectEthics(input.brief, [
    input.title,
    ...brand.visualRules,
    ...brand.negativeRules,
  ]);
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked project init: ${ethics.reasons.join("; ")}`);
  }

  const projectDir = getProjectDir(input.id, root);
  ensureDir(projectDir);
  ensureDir(path.join(projectDir, "overlays"));
  ensureDir(path.join(projectDir, "artifacts", "shots"));
  ensureDir(path.join(projectDir, "artifacts", "audio"));
  ensureDir(path.join(projectDir, "artifacts", "final"));

  copyBrandSnapshot(brand, projectDir, root);

  const now = new Date().toISOString();
  const meta = ProjectMetaSchema.parse({
    id: input.id,
    title: input.title,
    brandId: brand.id,
    aspectRatio: input.aspectRatio ?? "9:16",
    status: "active",
    createdAt: now,
    updatedAt: now,
  });

  const shots =
    input.shots ??
    (input.preset === "saas-30s"
      ? buildSaas30sShotsFromBrief(
          input.title,
          input.brief,
          brand,
          input.defaultProvider ?? "kie",
        )
      : buildDefaultShotsFromBrief(
          input.title,
          input.brief,
          brand,
          input.defaultProvider ?? "kie",
        ));
  const dagCheck = validateShotDag(shots);
  if (!dagCheck.valid) {
    throw new Error(`Invalid Shot DAG: ${dagCheck.errors.join("; ")}`);
  }

  const bible = ProductionBibleSchema.parse({
    projectId: meta.id,
    brandId: brand.id,
    brandSnapshotHash: hashBrandKit(brand),
    aspectRatio: meta.aspectRatio,
    targetDurationSec: Number(
      shots.reduce((sum, s) => sum + s.targetDurationSec, 0).toFixed(2),
    ),
    styleDirectives: brand.visualRules,
    negativePrompt: brand.negativeRules.join("; "),
    audio: {
      narration: "none",
      music: input.musicBackend ?? "shared_bed",
      captions: "hyperframes",
    },
  });

  const ledger = LedgerSchema.parse({
    maxBudgetUsd: input.maxBudgetUsd ?? 1.5,
    spentUsd: 0,
    creditsSavedEstimateUsd: 0,
    approvedSpendIds: [],
    entries: [],
  });

  fs.writeFileSync(path.join(projectDir, "brief.md"), `# ${meta.title}\n\n${input.brief.trim()}\n`, "utf8");
  writeJsonAtomic(path.join(projectDir, "project.json"), meta);
  writeJsonAtomic(path.join(projectDir, "bible.json"), bible);
  writeJsonAtomic(path.join(projectDir, "shots.json"), ShotsFileSchema.parse({ projectId: meta.id, shots }));
  writeJsonAtomic(path.join(projectDir, "ledger.json"), ledger);

  appendRunEvent(
    meta.id,
    {
      timestamp: now,
      projectId: meta.id,
      actor: "director",
      action: "project_init",
      status: "ok",
      details: { brandId: brand.id, shotCount: shots.length, maxBudgetUsd: ledger.maxBudgetUsd },
    },
    root,
  );

  return { meta, bible, shots };
}

export function syncBrandSnapshot(
  projectId: string,
  root = getRepoRoot(),
): { updated: boolean; brandSnapshotHash: string } {
  const projectDir = getProjectDir(projectId, root);
  const meta = ProjectMetaSchema.parse(readJson<unknown>(path.join(projectDir, "project.json")));
  const brand = getBrand(meta.brandId, root);
  const biblePath = path.join(projectDir, "bible.json");
  const bible = ProductionBibleSchema.parse(readJson<unknown>(biblePath));

  const nextHash = hashBrandKit(brand);
  copyBrandSnapshot(brand, projectDir, root);

  const nextBible = ProductionBibleSchema.parse({
    ...bible,
    brandSnapshotHash: nextHash,
    styleDirectives: brand.visualRules,
    negativePrompt: brand.negativeRules.join("; "),
  });
  writeJsonAtomic(biblePath, nextBible);

  appendRunEvent(
    projectId,
    {
      timestamp: new Date().toISOString(),
      projectId,
      actor: "human",
      action: "sync_brand_snapshot",
      status: "ok",
      details: { brandId: brand.id, brandSnapshotHash: nextHash },
    },
    root,
  );

  return { updated: bible.brandSnapshotHash !== nextHash, brandSnapshotHash: nextHash };
}

export function readProjectShots(projectId: string, root = getRepoRoot()): Shot[] {
  const filePath = path.join(getProjectDir(projectId, root), "shots.json");
  return ShotsFileSchema.parse(readJson<unknown>(filePath)).shots;
}

export function writeProjectShots(
  projectId: string,
  shots: Shot[],
  root = getRepoRoot(),
): void {
  const filePath = path.join(getProjectDir(projectId, root), "shots.json");
  writeJsonAtomic(filePath, ShotsFileSchema.parse({ projectId, shots }));
}

export function listProjects(root = getRepoRoot()): ProjectMeta[] {
  const dir = getProjectsDir(root);
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const projects: ProjectMeta[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const metaPath = path.join(dir, entry.name, "project.json");
    if (fs.existsSync(metaPath)) {
      projects.push(ProjectMetaSchema.parse(readJson<unknown>(metaPath)));
    }
  }
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
