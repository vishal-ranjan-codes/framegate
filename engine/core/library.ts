import fs from "node:fs";
import path from "node:path";
import { checkTemplateTokenCompliance } from "../../studio/lib/domain/brand-tokens.js";
import { ensureDir, getProjectDir, getRepoRoot, getSharedDir, readJson, writeJsonAtomic } from "./paths.js";

export interface SharedIndex {
  templates: Array<{
    id: string;
    title: string;
    path: string;
    promotedFrom?: string;
    promotedAt: string;
  }>;
  audio: Array<{ id: string; title: string; path: string }>;
}

/**
 * Promotes a project-local overlay HTML template into `shared/templates/<templateId>/`
 * only if it uses CSS custom properties (`--brand-*`) and contains zero hardcoded hex colors.
 */
export function promoteOverlayToShared(
  projectId: string,
  overlayRelPath: string,
  templateId: string,
  title: string,
  root = getRepoRoot(),
): { promotedPath: string } {
  const srcPath = path.join(getProjectDir(projectId, root), "overlays", overlayRelPath);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Overlay template not found: ${srcPath}`);
  }
  const html = fs.readFileSync(srcPath, "utf8");
  const compliance = checkTemplateTokenCompliance(html);
  if (!compliance.ok) {
    throw new Error(
      `Promotion blocked: template must use var(--brand-*) and zero hardcoded hex colors. usesBrandVars=${compliance.usesBrandVars}, hardcodedHexes=[${compliance.hardcodedHexes.join(", ")}]`,
    );
  }

  const destDir = path.join(getSharedDir(root), "templates", templateId);
  ensureDir(destDir);
  const destHtml = path.join(destDir, "index.html");
  fs.writeFileSync(destHtml, html, "utf8");

  const indexPath = path.join(getSharedDir(root), "index.json");
  const index: SharedIndex = fs.existsSync(indexPath)
    ? readJson<SharedIndex>(indexPath)
    : { templates: [], audio: [] };

  const filtered = index.templates.filter((t) => t.id !== templateId);
  filtered.push({
    id: templateId,
    title,
    path: `templates/${templateId}/index.html`,
    promotedFrom: projectId,
    promotedAt: new Date().toISOString(),
  });
  index.templates = filtered;
  writeJsonAtomic(indexPath, index);

  return { promotedPath: destHtml };
}
