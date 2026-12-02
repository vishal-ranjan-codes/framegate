import type { BrandKit, ProductionBible, ProviderId, Shot } from "../../studio/lib/domain/schemas.js";

export interface GenerateClipContext {
  projectId: string;
  projectDir: string;
  shot: Shot;
  bible: ProductionBible;
  brand: BrandKit;
  version: number;
  outVideoPath: string;
  anchorFramePath?: string;
  dryRun?: boolean;
  onJobCreated?: (jobId: string) => void;
}

export interface GenerateClipResult {
  videoPath: string;
  costUsd: number;
  modelId?: string;
  jobId?: string;
  note?: string;
}

export interface VideoProviderAdapter {
  readonly id: ProviderId;
  readonly supportsI2v: boolean;
  estimateCostUsd(shot: Shot, dryRun?: boolean): number;
  generateClip(ctx: GenerateClipContext): Promise<GenerateClipResult>;
}
