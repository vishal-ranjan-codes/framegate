import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Resolves the FrameGate repository root reliably regardless of cwd.
 */
export function getRepoRoot(): string {
  return path.resolve(__dirname, "..", "..");
}

export function getBrandsDir(root = getRepoRoot()): string {
  return path.join(root, "brands");
}

export function getBrandDir(brandId: string, root = getRepoRoot()): string {
  return path.join(getBrandsDir(root), brandId);
}

export function getProjectsDir(root = getRepoRoot()): string {
  return path.join(root, "projects");
}

export function getProjectDir(projectId: string, root = getRepoRoot()): string {
  return path.join(getProjectsDir(root), projectId);
}

export function getSharedDir(root = getRepoRoot()): string {
  return path.join(root, "shared");
}

export function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function readJson<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, filePath);
}
