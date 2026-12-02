import fs from "node:fs";
import path from "node:path";
import { compileTokensCss, hashBrandKit } from "@/lib/domain/brand-tokens";
import { evaluateProjectEthics } from "@/lib/domain/ethics";
import { calculateVideoCac } from "@/lib/domain/ledger";
import {
  BrandKitSchema,
  LedgerSchema,
  ProductionBibleSchema,
  ProjectMetaSchema,
  RunEventSchema,
  ShotsFileSchema,
  type BrandKit,
  type Ledger,
  type ProductionBible,
  type ProjectMeta,
  type RunEvent,
  type Shot,
} from "@/lib/domain/schemas";

export interface SharedTemplateItem {
  id: string;
  title: string;
  path: string;
  html: string;
}

export interface ProviderStatusItem {
  id: string;
  name: string;
  mode: string;
  enabledByDefault: boolean;
  envKey?: string;
  configured: boolean;
  baseUrl?: string;
  defaultT2vModel?: string;
  defaultI2vModel?: string;
  estimatedCostPerSecUsd: number;
  supportsI2v: boolean;
}

export interface ProjectSummary {
  meta: ProjectMeta;
  brand?: BrandKit;
  ledger: Ledger;
  shots: Shot[];
  cac: ReturnType<typeof calculateVideoCac>;
  hasFinalCut: boolean;
}

export interface ProjectDetail {
  meta: ProjectMeta;
  bible: ProductionBible;
  brand?: BrandKit;
  brandInSync: boolean;
  ledger: Ledger;
  shots: Shot[];
  runs: RunEvent[];
  briefMarkdown: string;
  cac: ReturnType<typeof calculateVideoCac>;
  hasFinalCut: boolean;
  finalCutUrl: string | null;
}

export function isVercelShowcaseMode(): boolean {
  return (
    process.env.VERCEL === "1" ||
    process.env.FRAMEGATE_SHOWCASE_MODE === "1"
  );
}

export function getStudioDir(): string {
  const cwd = process.cwd();
  if (path.basename(cwd) === "studio") return cwd;
  const candidate = path.join(cwd, "studio");
  if (fs.existsSync(candidate)) return candidate;
  return cwd;
}

export function getWorkspaceRoot(): string {
  return path.resolve(getStudioDir(), "..");
}

export function getShowcaseDir(): string {
  return path.join(getStudioDir(), "public", "showcase");
}

function getDataRoot(): string {
  return isVercelShowcaseMode() ? getShowcaseDir() : getWorkspaceRoot();
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, filePath);
}

export function resolveMediaUrl(repoRelativePath: string): string {
  const clean = repoRelativePath.replace(/^\/+/, "").replace(/\\/g, "/");
  if (isVercelShowcaseMode()) {
    return `/showcase/${clean}`;
  }
  return `/api/media?path=${encodeURIComponent(clean)}`;
}

export function resolveProjectMediaUrl(
  projectId: string,
  projectRelativePath: string,
): string {
  const clean = projectRelativePath.replace(/^\/+/, "").replace(/\\/g, "/");
  return resolveMediaUrl(`projects/${projectId}/${clean}`);
}

export function resolveBrandLogoUrl(brand: BrandKit): string {
  return resolveMediaUrl(`brands/${brand.id}/${brand.logoPath}`);
}

export function getStorageModeLabel(): "showcase" | "local" {
  return isVercelShowcaseMode() ? "showcase" : "local";
}

export function listBrands(): BrandKit[] {
  const root = getDataRoot();
  const brandsDir = path.join(root, "brands");
  if (!fs.existsSync(brandsDir)) {
    const manifest = readJsonSafe<{ brands?: unknown[] }>(
      path.join(getShowcaseDir(), "manifest.json"),
    );
    if (manifest?.brands) {
      return manifest.brands
        .map((b) => BrandKitSchema.safeParse(b))
        .filter((r): r is { success: true; data: BrandKit } => r.success)
        .map((r) => r.data);
    }
    return [];
  }

  const entries = fs.readdirSync(brandsDir, { withFileTypes: true });
  const brands: BrandKit[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const raw = readJsonSafe<unknown>(path.join(brandsDir, entry.name, "brand.json"));
    if (!raw) continue;
    const parsed = BrandKitSchema.safeParse(raw);
    if (parsed.success) brands.push(parsed.data);
  }
  return brands.sort((a, b) => a.id.localeCompare(b.id));
}

export function getBrand(brandId: string): BrandKit | null {
  const root = getDataRoot();
  const raw = readJsonSafe<unknown>(path.join(root, "brands", brandId, "brand.json"));
  if (!raw) return null;
  const parsed = BrandKitSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const DEFAULT_SVG_LOGO = (name: string, primary: string, bg: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none">
  <rect width="160" height="160" rx="28" fill="${bg}"/>
  <circle cx="80" cy="80" r="46" stroke="${primary}" stroke-width="8"/>
  <text x="80" y="88" text-anchor="middle" fill="${primary}" font-family="sans-serif" font-size="28" font-weight="700">${name.slice(0, 2).toUpperCase()}</text>
</svg>
`;

export function saveLocalBrand(
  input: Omit<BrandKit, "updatedAt">,
): BrandKit {
  if (isVercelShowcaseMode()) {
    throw new Error("Brand writes are disabled in Vercel Showcase Mode (read-only demo).");
  }
  const ethics = evaluateProjectEthics(`${input.name} ${input.tagline}`, [
    ...input.visualRules,
    ...input.negativeRules,
  ]);
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked brand save: ${ethics.reasons.join("; ")}`);
  }

  const brand = BrandKitSchema.parse({
    ...input,
    updatedAt: new Date().toISOString(),
  });
  const dir = path.join(getWorkspaceRoot(), "brands", brand.id);
  fs.mkdirSync(dir, { recursive: true });
  writeJsonAtomic(path.join(dir, "brand.json"), brand);
  fs.writeFileSync(path.join(dir, "tokens.css"), compileTokensCss(brand), "utf8");

  const logoPath = path.join(dir, brand.logoPath);
  if (!fs.existsSync(logoPath)) {
    fs.writeFileSync(
      logoPath,
      DEFAULT_SVG_LOGO(brand.name, brand.palette.primary, brand.palette.bg),
      "utf8",
    );
  }
  return brand;
}

export function listSharedTemplates(): SharedTemplateItem[] {
  const showcaseShared = path.join(getShowcaseDir(), "shared");
  const showcaseRoot = getShowcaseDir();
  const workspaceShared = path.join(getWorkspaceRoot(), "shared");

  const candidateDirs = isVercelShowcaseMode()
    ? [showcaseShared, showcaseRoot, workspaceShared]
    : [workspaceShared, showcaseShared];

  const baseDir =
    candidateDirs.find((dir) => fs.existsSync(path.join(dir, "index.json"))) ??
    candidateDirs[0];

  const indexData = readJsonSafe<{
    templates?: Array<{ id: string; title: string; path: string }>;
  }>(path.join(baseDir, "index.json"));

  const items = indexData?.templates ?? [
    { id: "intro-card", title: "Branded Intro Card", path: "templates/intro-card/index.html" },
    { id: "lower-third", title: "Lower-Third Callout", path: "templates/lower-third/index.html" },
    { id: "cta-outro", title: "Branded End CTA", path: "templates/cta-outro/index.html" },
  ];

  const resolved: SharedTemplateItem[] = [];
  for (const item of items) {
    const htmlPath = path.join(baseDir, item.path);
    if (!fs.existsSync(htmlPath)) continue;
    resolved.push({
      id: item.id,
      title: item.title,
      path: item.path,
      html: fs.readFileSync(htmlPath, "utf8"),
    });
  }
  return resolved;
}

export function listProjects(): ProjectSummary[] {
  const root = getDataRoot();
  const projectsDir = path.join(root, "projects");
  if (!fs.existsSync(projectsDir)) return [];

  const brandsMap = new Map(listBrands().map((b) => [b.id, b]));
  const entries = fs.readdirSync(projectsDir, { withFileTypes: true });
  const summaries: ProjectSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const pDir = path.join(projectsDir, entry.name);
    const metaRaw = readJsonSafe<unknown>(path.join(pDir, "project.json"));
    const ledgerRaw = readJsonSafe<unknown>(path.join(pDir, "ledger.json"));
    const shotsRaw = readJsonSafe<unknown>(path.join(pDir, "shots.json"));

    const metaParsed = ProjectMetaSchema.safeParse(metaRaw);
    const ledgerParsed = LedgerSchema.safeParse(ledgerRaw);
    const shotsParsed = ShotsFileSchema.safeParse(shotsRaw);

    if (!metaParsed.success || !ledgerParsed.success || !shotsParsed.success) {
      continue;
    }

    const meta = metaParsed.data;
    const ledger = ledgerParsed.data;
    const shots = shotsParsed.data.shots;
    const hasFinalCut = fs.existsSync(
      path.join(pDir, "artifacts", "final", "cut.mp4"),
    );

    summaries.push({
      meta,
      brand: brandsMap.get(meta.brandId),
      ledger,
      shots,
      cac: calculateVideoCac(ledger, shots),
      hasFinalCut,
    });
  }

  return summaries.sort((a, b) =>
    b.meta.updatedAt.localeCompare(a.meta.updatedAt),
  );
}

export function getProjectDetail(projectId: string): ProjectDetail | null {
  const root = getDataRoot();
  const pDir = path.join(root, "projects", projectId);
  if (!fs.existsSync(pDir)) return null;

  const metaParsed = ProjectMetaSchema.safeParse(
    readJsonSafe<unknown>(path.join(pDir, "project.json")),
  );
  const bibleParsed = ProductionBibleSchema.safeParse(
    readJsonSafe<unknown>(path.join(pDir, "bible.json")),
  );
  const ledgerParsed = LedgerSchema.safeParse(
    readJsonSafe<unknown>(path.join(pDir, "ledger.json")),
  );
  const shotsParsed = ShotsFileSchema.safeParse(
    readJsonSafe<unknown>(path.join(pDir, "shots.json")),
  );

  if (
    !metaParsed.success ||
    !bibleParsed.success ||
    !ledgerParsed.success ||
    !shotsParsed.success
  ) {
    return null;
  }

  const meta = metaParsed.data;
  const bible = bibleParsed.data;
  const ledger = ledgerParsed.data;
  const shots = shotsParsed.data.shots;

  const snapshotBrandRaw = readJsonSafe<unknown>(
    path.join(pDir, "brand-snapshot", "brand.json"),
  );
  const snapshotBrand = BrandKitSchema.safeParse(snapshotBrandRaw);
  const liveBrand = getBrand(meta.brandId);
  const brand = liveBrand ?? (snapshotBrand.success ? snapshotBrand.data : undefined);

  const brandInSync = liveBrand
    ? hashBrandKit(liveBrand) === bible.brandSnapshotHash
    : true;

  const runsPath = path.join(pDir, "runs.jsonl");
  const runs: RunEvent[] = [];
  if (fs.existsSync(runsPath)) {
    for (const line of fs.readFileSync(runsPath, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const parsed = RunEventSchema.safeParse(JSON.parse(line));
        if (parsed.success) runs.push(parsed.data);
      } catch {
        // skip malformed line
      }
    }
  }

  const briefPath = path.join(pDir, "brief.md");
  const briefMarkdown = fs.existsSync(briefPath)
    ? fs.readFileSync(briefPath, "utf8")
    : "";

  const cutFile = path.join(pDir, "artifacts", "final", "cut.mp4");
  const hasFinalCut = fs.existsSync(cutFile);

  return {
    meta,
    bible,
    brand,
    brandInSync,
    ledger,
    shots,
    runs,
    briefMarkdown,
    cac: calculateVideoCac(ledger, shots),
    hasFinalCut,
    finalCutUrl: hasFinalCut
      ? resolveProjectMediaUrl(projectId, "artifacts/final/cut.mp4")
      : null,
  };
}

export function createLocalProject(input: {
  id: string;
  title: string;
  brandId: string;
  brief: string;
  aspectRatio: "9:16" | "16:9";
  maxBudgetUsd: number;
}): ProjectMeta {
  if (isVercelShowcaseMode()) {
    throw new Error("Project creation is disabled in Vercel Showcase Mode (read-only demo).");
  }

  const brand = getBrand(input.brandId);
  if (!brand) {
    throw new Error(`Brand "${input.brandId}" not found.`);
  }

  const ethics = evaluateProjectEthics(input.brief, [
    input.title,
    ...brand.visualRules,
    ...brand.negativeRules,
  ]);
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked project creation: ${ethics.reasons.join("; ")}`);
  }

  const root = getWorkspaceRoot();
  const projectDir = path.join(root, "projects", input.id);
  fs.mkdirSync(path.join(projectDir, "brand-snapshot"), { recursive: true });
  fs.mkdirSync(path.join(projectDir, "overlays"), { recursive: true });
  fs.mkdirSync(path.join(projectDir, "artifacts", "shots"), { recursive: true });
  fs.mkdirSync(path.join(projectDir, "artifacts", "audio"), { recursive: true });
  fs.mkdirSync(path.join(projectDir, "artifacts", "final"), { recursive: true });

  const brandDir = path.join(root, "brands", brand.id);
  for (const file of ["brand.json", "tokens.css", brand.logoPath]) {
    const src = path.join(brandDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(projectDir, "brand-snapshot", path.basename(file)));
    }
  }

  const now = new Date().toISOString();
  const meta = ProjectMetaSchema.parse({
    id: input.id,
    title: input.title,
    brandId: brand.id,
    aspectRatio: input.aspectRatio,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });

  const shots: Shot[] = [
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
      provider: "wavespeed",
      dependsOn: [],
      continuityMode: "none",
      targetDurationSec: 5,
      prompt: `${input.title}: ${input.brief}. Visual rules: ${brand.visualRules.join("; ")}.`,
      status: "planned",
      attempts: [],
    },
    {
      id: "shot-2",
      order: 2,
      title: "Continuity Product Close-up + Callout",
      kind: "hybrid_overlay",
      provider: "wavespeed",
      dependsOn: ["shot-1"],
      continuityMode: "i2v_last_frame",
      targetDurationSec: 5,
      prompt: `Continue seamlessly from previous shot. ${input.brief}. Maintain ${brand.name} lighting and palette (${brand.palette.primary} on ${brand.palette.bg}).`,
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
      music: "shared_bed",
      captions: "hyperframes",
    },
  });

  const ledger = LedgerSchema.parse({
    maxBudgetUsd: input.maxBudgetUsd,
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

  const event = RunEventSchema.parse({
    timestamp: now,
    projectId: meta.id,
    actor: "director",
    action: "project_init",
    status: "ok",
    details: { brandId: brand.id, shotCount: shots.length, maxBudgetUsd: ledger.maxBudgetUsd, source: "studio" },
  });
  fs.appendFileSync(path.join(projectDir, "runs.jsonl"), `${JSON.stringify(event)}\n`, "utf8");

  return meta;
}

export function syncLocalProjectBrand(projectId: string): { updated: boolean; brandSnapshotHash: string } {
  if (isVercelShowcaseMode()) {
    throw new Error("Sync brand is disabled in Vercel Showcase Mode.");
  }
  const root = getWorkspaceRoot();
  const projectDir = path.join(root, "projects", projectId);
  const meta = ProjectMetaSchema.parse(readJsonSafe<unknown>(path.join(projectDir, "project.json")));
  const brand = getBrand(meta.brandId);
  if (!brand) throw new Error(`Brand "${meta.brandId}" not found.`);

  const biblePath = path.join(projectDir, "bible.json");
  const bible = ProductionBibleSchema.parse(readJsonSafe<unknown>(biblePath));
  const nextHash = hashBrandKit(brand);

  const brandDir = path.join(root, "brands", brand.id);
  const snapDir = path.join(projectDir, "brand-snapshot");
  fs.mkdirSync(snapDir, { recursive: true });
  for (const file of ["brand.json", "tokens.css", brand.logoPath]) {
    const src = path.join(brandDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(snapDir, path.basename(file)));
    }
  }

  const nextBible = ProductionBibleSchema.parse({
    ...bible,
    brandSnapshotHash: nextHash,
    styleDirectives: brand.visualRules,
    negativePrompt: brand.negativeRules.join("; "),
  });
  writeJsonAtomic(biblePath, nextBible);

  const event = RunEventSchema.parse({
    timestamp: new Date().toISOString(),
    projectId,
    actor: "human",
    action: "sync_brand_snapshot",
    status: "ok",
    details: { brandId: brand.id, brandSnapshotHash: nextHash, source: "studio" },
  });
  fs.appendFileSync(path.join(projectDir, "runs.jsonl"), `${JSON.stringify(event)}\n`, "utf8");

  return { updated: bible.brandSnapshotHash !== nextHash, brandSnapshotHash: nextHash };
}

export function approveLocalSpendId(projectId: string, spendId: string): Ledger {
  if (isVercelShowcaseMode()) {
    throw new Error("Spend approval writes are disabled in Vercel Showcase Mode.");
  }
  const projectDir = path.join(getWorkspaceRoot(), "projects", projectId);
  const ledgerPath = path.join(projectDir, "ledger.json");
  const ledger = LedgerSchema.parse(readJsonSafe<unknown>(ledgerPath));
  if (ledger.approvedSpendIds.includes(spendId)) {
    return ledger;
  }
  const updated = LedgerSchema.parse({
    ...ledger,
    approvedSpendIds: [...ledger.approvedSpendIds, spendId],
  });
  writeJsonAtomic(ledgerPath, updated);

  const event = RunEventSchema.parse({
    timestamp: new Date().toISOString(),
    projectId,
    actor: "human",
    action: "approve_spend",
    status: "approved",
    details: { spendId, source: "studio" },
  });
  fs.appendFileSync(path.join(projectDir, "runs.jsonl"), `${JSON.stringify(event)}\n`, "utf8");
  return updated;
}

const DEFAULT_PROVIDERS_CONFIG = {
  wavespeed: {
    id: "wavespeed",
    name: "WaveSpeedAI (REST API v3)",
    mode: "rest_api",
    enabledByDefault: true,
    envKey: "WAVESPEED_API_KEY",
    baseUrl: "https://api.wavespeed.ai/api/v3",
    defaultT2vModel: "alibaba/wan-2.1/t2v-720p",
    defaultI2vModel: "alibaba/wan-2.1/i2v-720p",
    estimatedCostPerSecUsd: 0.05,
    supportsI2v: true,
  },
  kie: {
    id: "kie",
    name: "Kie.ai (REST API v1)",
    mode: "rest_api",
    enabledByDefault: true,
    envKey: "KIE_API_KEY",
    baseUrl: "https://api.kie.ai/api/v1",
    defaultT2vModel: "kling/v2-1-standard",
    defaultI2vModel: "kling/v2-1-standard",
    estimatedCostPerSecUsd: 0.065,
    supportsI2v: true,
  },
  hyperframes: {
    id: "hyperframes",
    name: "HyperFrames (Local Code-to-Video)",
    mode: "code_to_video",
    enabledByDefault: true,
    estimatedCostPerSecUsd: 0.0,
    supportsI2v: false,
  },
  hitl: {
    id: "hitl",
    name: "HITL Web Bridge (Google Flow / Higgsfield / OpenArt)",
    mode: "hitl_bridge",
    enabledByDefault: true,
    estimatedCostPerSecUsd: 0.0,
    supportsI2v: true,
  },
};

function readConfiguredEnvKeysFromRoot(): Set<string> {
  const configured = new Set<string>();
  if (isVercelShowcaseMode()) return configured;

  const envPath = path.join(getWorkspaceRoot(), ".env");
  if (!fs.existsSync(envPath)) return configured;

  try {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (key && val.length > 0) configured.add(key);
    }
  } catch {
    // ignore unreadable .env
  }
  return configured;
}

export function listProviderStatuses(): ProviderStatusItem[] {
  const providersPath = isVercelShowcaseMode()
    ? path.join(getShowcaseDir(), "providers.json")
    : path.join(getWorkspaceRoot(), "providers.json");

  const raw = readJsonSafe<{ providers?: Record<string, Record<string, unknown>> }>(providersPath);
  const providersMap = raw?.providers ?? DEFAULT_PROVIDERS_CONFIG;
  const rootEnvKeys = readConfiguredEnvKeysFromRoot();

  return Object.values(providersMap).map((p) => {
    const envKey = typeof p.envKey === "string" ? p.envKey : undefined;
    const configured = envKey
      ? Boolean(
          (process.env[envKey] && String(process.env[envKey]).trim().length > 0) ||
            rootEnvKeys.has(envKey),
        )
      : true;
    return {
      id: String(p.id),
      name: String(p.name),
      mode: String(p.mode),
      enabledByDefault: Boolean(p.enabledByDefault ?? true),
      envKey,
      configured,
      baseUrl: typeof p.baseUrl === "string" ? p.baseUrl : undefined,
      defaultT2vModel: typeof p.defaultT2vModel === "string" ? p.defaultT2vModel : undefined,
      defaultI2vModel: typeof p.defaultI2vModel === "string" ? p.defaultI2vModel : undefined,
      estimatedCostPerSecUsd: Number(p.estimatedCostPerSecUsd ?? 0),
      supportsI2v: Boolean(p.supportsI2v),
    };
  });
}
