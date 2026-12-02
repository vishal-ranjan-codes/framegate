import fs from "node:fs";
import path from "node:path";
import { compileTokensCss } from "../../studio/lib/domain/brand-tokens.js";
import { evaluateProjectEthics } from "../../studio/lib/domain/ethics.js";
import { BrandKitSchema, type BrandKit } from "../../studio/lib/domain/schemas.js";
import {
  ensureDir,
  getBrandDir,
  getBrandsDir,
  getRepoRoot,
  readJson,
  writeJsonAtomic,
} from "./paths.js";

const DEFAULT_SVG_LOGO = (name: string, primary: string, bg: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none">
  <rect width="160" height="160" rx="28" fill="${bg}"/>
  <circle cx="80" cy="80" r="46" stroke="${primary}" stroke-width="8"/>
  <text x="80" y="88" text-anchor="middle" fill="${primary}" font-family="sans-serif" font-size="28" font-weight="700">${name.slice(0, 2).toUpperCase()}</text>
</svg>
`;

export function createOrUpdateBrand(
  input: Omit<BrandKit, "updatedAt">,
  root = getRepoRoot(),
): { brand: BrandKit; dir: string } {
  const ethics = evaluateProjectEthics(
    `${input.name} ${input.tagline}`,
    [...input.visualRules, ...input.negativeRules],
  );
  if (ethics.blocked) {
    throw new Error(`Ethics guardrail blocked brand creation: ${ethics.reasons.join("; ")}`);
  }

  const brand = BrandKitSchema.parse({
    ...input,
    updatedAt: new Date().toISOString(),
  });

  const dir = getBrandDir(brand.id, root);
  ensureDir(dir);

  writeJsonAtomic(path.join(dir, "brand.json"), brand);
  fs.writeFileSync(path.join(dir, "tokens.css"), compileTokensCss(brand), "utf8");

  const logoFullPath = path.join(dir, brand.logoPath);
  if (!fs.existsSync(logoFullPath)) {
    fs.writeFileSync(
      logoFullPath,
      DEFAULT_SVG_LOGO(brand.name, brand.palette.primary, brand.palette.bg),
      "utf8",
    );
  }

  return { brand, dir };
}

export function getBrand(brandId: string, root = getRepoRoot()): BrandKit {
  const filePath = path.join(getBrandDir(brandId, root), "brand.json");
  if (!fs.existsSync(filePath)) {
    throw new Error(`Brand "${brandId}" not found at ${filePath}`);
  }
  return BrandKitSchema.parse(readJson<unknown>(filePath));
}

export function listBrands(root = getRepoRoot()): BrandKit[] {
  const dir = getBrandsDir(root);
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const brands: BrandKit[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const jsonPath = path.join(dir, entry.name, "brand.json");
    if (fs.existsSync(jsonPath)) {
      brands.push(BrandKitSchema.parse(readJson<unknown>(jsonPath)));
    }
  }
  return brands.sort((a, b) => a.id.localeCompare(b.id));
}
