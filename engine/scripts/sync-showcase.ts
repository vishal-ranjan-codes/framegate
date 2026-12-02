import fs from "node:fs";
import path from "node:path";
import { listBrands } from "../core/brand.js";
import { ensureDir, getRepoRoot, writeJsonAtomic } from "../core/paths.js";
import { listProjects } from "../core/project.js";

function copyFileClean(src: string, dest: string) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyDirRecursive(
  srcDir: string,
  destDir: string,
  shouldSkip?: (relPath: string, entryName: string) => boolean,
  baseDir = srcDir,
) {
  if (!fs.existsSync(srcDir)) return;
  ensureDir(destDir);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    const relPath = path.relative(baseDir, srcPath).replace(/\\/g, "/");
    if (shouldSkip?.(relPath, entry.name)) continue;

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, shouldSkip, baseDir);
    } else if (entry.isFile()) {
      copyFileClean(srcPath, destPath);
    }
  }
}

function main() {
  const root = getRepoRoot();
  const showcaseDir = path.join(root, "studio", "public", "showcase");

  if (fs.existsSync(showcaseDir)) {
    fs.rmSync(showcaseDir, { recursive: true, force: true });
  }
  ensureDir(showcaseDir);

  // 1. Copy brands/
  copyDirRecursive(path.join(root, "brands"), path.join(showcaseDir, "brands"));

  // 2. Copy shared/index.json and shared/templates/
  const sharedSrc = path.join(root, "shared");
  const sharedDest = path.join(showcaseDir, "shared");
  if (fs.existsSync(path.join(sharedSrc, "index.json"))) {
    copyFileClean(path.join(sharedSrc, "index.json"), path.join(sharedDest, "index.json"));
  }
  copyDirRecursive(path.join(sharedSrc, "templates"), path.join(sharedDest, "templates"));

  // 3. Copy providers.json (contains zero secrets, only public presets & envKey names)
  if (fs.existsSync(path.join(root, "providers.json"))) {
    copyFileClean(path.join(root, "providers.json"), path.join(showcaseDir, "providers.json"));
  }

  // 4. Copy projects/ (skipping tmp/, hf-*, and audio intermediates)
  const projectsSrc = path.join(root, "projects");
  const projectsDest = path.join(showcaseDir, "projects");
  copyDirRecursive(projectsSrc, projectsDest, (rel, name) => {
    if (name === "tmp" || name.startsWith("hf-")) return true;
    if (rel.includes("/artifacts/audio/")) return true;
    if (name.endsWith("-overlay.mp4")) return true;
    return false;
  });

  // 5. Write manifest.json
  const brands = listBrands(root);
  const projects = listProjects(root);
  const manifest = {
    syncedAt: new Date().toISOString(),
    brands,
    projects,
  };
  writeJsonAtomic(path.join(showcaseDir, "manifest.json"), manifest);

  console.log(
    JSON.stringify(
      {
        synced: true,
        showcaseDir,
        brandCount: brands.length,
        projectCount: projects.length,
      },
      null,
      2,
    ),
  );
}

main();
