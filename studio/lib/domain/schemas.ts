import { z } from "zod";

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Expected 6-digit hex color like #00E5FF");

export const BrandPaletteSchema = z.object({
  primary: HexColorSchema,
  secondary: HexColorSchema,
  bg: HexColorSchema,
  surface: HexColorSchema,
  text: HexColorSchema,
  accent: HexColorSchema,
});

export const BrandKitSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "Brand id must be lowercase slug"),
  name: z.string().min(1),
  tagline: z.string().min(1),
  palette: BrandPaletteSchema,
  fonts: z.object({
    display: z.string().min(1),
    body: z.string().min(1),
  }),
  visualRules: z.array(z.string()).default([]),
  negativeRules: z.array(z.string()).default([]),
  logoPath: z.string().default("logo.svg"),
  updatedAt: z.string(),
});
export type BrandKit = z.infer<typeof BrandKitSchema>;

export const AudioConfigSchema = z.object({
  narration: z.enum(["none", "local_tts"]).default("none"),
  music: z.enum(["none", "shared_bed", "suno"]).default("shared_bed"),
  captions: z.enum(["none", "hyperframes", "burned_ass"]).default("hyperframes"),
});

export const ProductionBibleSchema = z.object({
  projectId: z.string().min(1),
  brandId: z.string().min(1),
  brandSnapshotHash: z.string().min(1),
  aspectRatio: z.enum(["9:16", "16:9"]).default("9:16"),
  targetDurationSec: z.number().positive(),
  styleDirectives: z.array(z.string()).default([]),
  negativePrompt: z.string().default(""),
  audio: AudioConfigSchema.default({
    narration: "none",
    music: "shared_bed",
    captions: "hyperframes",
  }),
});
export type ProductionBible = z.infer<typeof ProductionBibleSchema>;

export const ShotKindSchema = z.enum([
  "motion_graphic",
  "generative_ai",
  "hybrid_overlay",
]);
export type ShotKind = z.infer<typeof ShotKindSchema>;

export const ProviderIdSchema = z.enum([
  "wavespeed",
  "kie",
  "hyperframes",
  "hitl",
]);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ShotStatusSchema = z.enum([
  "planned",
  "awaiting_approval",
  "generating",
  "inspecting",
  "refining",
  "sealed",
  "awaiting_hitl",
  "stalled",
  "exhausted",
  "error",
]);
export type ShotStatus = z.infer<typeof ShotStatusSchema>;

export const L1CheckSchema = z.object({
  passed: z.boolean(),
  durationSec: z.number().nonnegative(),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  aspectRatioOk: z.boolean(),
  hasBlackFrames: z.boolean(),
  errors: z.array(z.string()).default([]),
});
export type L1Check = z.infer<typeof L1CheckSchema>;

export const L4CritiqueSchema = z.object({
  checkerMode: z.enum(["subagent", "manual"]),
  totalScore: z.number().min(0).max(100),
  lenses: z.object({
    briefFidelity: z.number().min(0).max(30),
    brandConsistency: z.number().min(0).max(30),
    continuity: z.number().min(0).max(20),
    artifactsSafeZones: z.number().min(0).max(20),
  }),
  defects: z.array(z.string()).default([]),
  promptDiff: z.string().optional(),
  reasoning: z.string().optional(),
  scoredAt: z.string(),
});
export type L4Critique = z.infer<typeof L4CritiqueSchema>;

export const ShotAttemptSchema = z.object({
  version: z.number().int().positive(),
  createdAt: z.string(),
  provider: ProviderIdSchema,
  modelId: z.string().optional(),
  promptUsed: z.string(),
  anchorFramePath: z.string().optional(),
  videoPath: z.string(),
  frames: z
    .object({
      start: z.string(),
      mid: z.string(),
      end: z.string(),
      last: z.string(),
    })
    .optional(),
  l1Check: L1CheckSchema.optional(),
  l4Critique: L4CritiqueSchema.optional(),
  costUsd: z.number().nonnegative(),
});
export type ShotAttempt = z.infer<typeof ShotAttemptSchema>;

export const ShotSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  order: z.number().int().nonnegative(),
  title: z.string().min(1),
  kind: ShotKindSchema,
  provider: ProviderIdSchema,
  modelId: z.string().optional(),
  dependsOn: z.array(z.string()).default([]),
  continuityMode: z.enum(["none", "i2v_last_frame"]).default("none"),
  targetDurationSec: z.number().positive(),
  prompt: z.string().min(1),
  overlayText: z.string().optional(),
  templateId: z.string().optional(),
  status: ShotStatusSchema.default("planned"),
  attempts: z.array(ShotAttemptSchema).default([]),
  sealedVersion: z.number().int().positive().optional(),
});
export type Shot = z.infer<typeof ShotSchema>;

export const ShotsFileSchema = z.object({
  projectId: z.string().min(1),
  shots: z.array(ShotSchema),
});
export type ShotsFile = z.infer<typeof ShotsFileSchema>;

export const ProjectMetaSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  brandId: z.string().min(1),
  aspectRatio: z.enum(["9:16", "16:9"]).default("9:16"),
  status: z.enum(["active", "assembled", "stalled", "exhausted"]).default("active"),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProjectMeta = z.infer<typeof ProjectMetaSchema>;

export const LedgerEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  shotId: z.string(),
  version: z.number().int().positive(),
  provider: ProviderIdSchema,
  modelId: z.string().optional(),
  costUsd: z.number().nonnegative(),
  dryRun: z.boolean().default(false),
  note: z.string().optional(),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

export const LedgerSchema = z.object({
  maxBudgetUsd: z.number().positive(),
  spentUsd: z.number().nonnegative(),
  creditsSavedEstimateUsd: z.number().nonnegative().default(0),
  approvedSpendIds: z.array(z.string()).default([]),
  entries: z.array(LedgerEntrySchema).default([]),
});
export type Ledger = z.infer<typeof LedgerSchema>;

export const RunEventSchema = z.object({
  timestamp: z.string(),
  projectId: z.string(),
  shotId: z.string().optional(),
  actor: z.enum(["director", "maker", "checker", "editor", "human"]),
  action: z.string(),
  status: z.string(),
  costUsd: z.number().nonnegative().optional(),
  details: z.record(z.unknown()).optional(),
});
export type RunEvent = z.infer<typeof RunEventSchema>;

export const ProtectedTraitSchema = z.enum([
  "gender",
  "caste",
  "religion",
  "race",
  "region",
  "age",
  "disability",
]);
export type ProtectedTrait = z.infer<typeof ProtectedTraitSchema>;

export const EthicsVerdictSchema = z.object({
  allowed: z.boolean(),
  blocked: z.boolean(),
  severity: z.enum(["pass", "block"]),
  reasons: z.array(z.string()),
  traitsTriggered: z.array(ProtectedTraitSchema),
  timestamp: z.string(),
});
export type EthicsVerdict = z.infer<typeof EthicsVerdictSchema>;
